# Include inside the existing n8n HTTPS server block. Only the contact submission
# path is public; the workflow's transport calls bypass Nginx on loopback.
location = /webhook/portfolio-contact-v1 {
    access_log off;
    client_max_body_size 16k;
    limit_req zone=portfolio_contact_client burst=2 nodelay;
    limit_req zone=portfolio_contact_total burst=4 nodelay;
    limit_req_status 429;

    proxy_hide_header Access-Control-Allow-Origin;
    proxy_hide_header Access-Control-Allow-Methods;
    proxy_hide_header Access-Control-Allow-Headers;
    add_header Access-Control-Allow-Origin $portfolio_contact_origin always;
    add_header Access-Control-Allow-Methods "POST, OPTIONS" always;
    add_header Access-Control-Allow-Headers "Content-Type" always;
    add_header Vary Origin always;

    if ($portfolio_contact_origin = "") { return 403; }
    if ($request_method = OPTIONS) { return 204; }
    if ($request_method != POST) { return 405; }

    proxy_pass http://127.0.0.1:5678;
    proxy_http_version 1.1;
    proxy_set_header Host $server_name;
    proxy_set_header X-Forwarded-Host $server_name;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header X-Forwarded-Port 443;
    proxy_read_timeout 21s;
}
location ^~ /webhook/portfolio-contact-internal-v1- { return 404; }
location ^~ /webhook-test/portfolio-contact- { return 404; }
