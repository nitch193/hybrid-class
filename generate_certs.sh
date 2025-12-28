#!/bin/bash
mkdir -p certs
openssl req -newkey rsa:2048 -new -nodes -x509 -days 3650 -keyout certs/key.pem -out certs/cert.pem -subj "/C=US/ST=Denial/L=Springfield/O=Dis/CN=www.example.com"
echo "Certificates generated in certs/ directory."
