# Subir na Hostinger sem tocar no que já existe

No ar em https://isp-recomendacao.srv1934808.hstgr.cloud

1. Publicar a imagem com uma tag nova: `docker buildx build --platform linux/amd64 -t alvarocareli/isp-recomendacao:AAAAMMDD --push .`
2. No Docker Manager, atualizar **somente** o projeto `isp-recomendacao` com `compose.yaml` (ajustando a tag em `ISP_IMAGE`).
3. O Traefik que já roda na VPS (rede `traefik-proxy`) atende o endereço em `ISP_HOST` e emite o certificado. Nenhuma porta é publicada.

Sem login: serve para demonstração. Para desfazer: apagar apenas o projeto `isp-recomendacao`.
