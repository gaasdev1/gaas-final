# Database trust anchor

`supabase-root-2021.crt` is a public Supabase root CA certificate, downloaded over
HTTPS from the vendor's certificate distribution endpoint:

https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt

SHA-256 of the PEM file:
`700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7`

The backend uses this certificate in its own SSL context for Supabase database
connections, requiring certificate and hostname verification. Missing or invalid
trust files fail closed. The Docker image includes the same public certificate.
This file is unrelated to the temporary certificate used by the phone preview.

Vendor documentation: https://supabase.com/docs/guides/platform/ssl-enforcement
