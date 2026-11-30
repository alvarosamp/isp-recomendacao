# Subir na Hostinger sem tocar no que já existe

1. Publicar a imagem (uma vez, no computador): `docker buildx build --platform linux/amd64 -t alvarocareli/isp-recomendacao:20261129 --push .`
2. No Docker Manager, criar um projeto **novo** chamado `isp-recomendacao` e colar `compose.yaml`. Não editar os projetos existentes.
3. Antes do deploy, conferir que a porta 18090 está livre. Se não estiver, definir `ISP_PUBLIC_PORT`.
4. Liberar só essa porta no firewall e abrir `http://IP_DA_VPS:18090`.

Sem HTTPS nem login: serve para demonstração. Sem HTTPS, os arquivos importados continuam só no navegador.
Para desfazer: apagar apenas o projeto `isp-recomendacao`.
