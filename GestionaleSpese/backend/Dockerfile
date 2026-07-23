FROM python:3.12-slim

WORKDIR /app

# curl: usato dall'healthcheck di docker-compose su /api/health
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Cartella allegati (foto scontrini). In docker-compose è montata su un
# volume dedicato, così i file sopravvivono ai riavvii.
RUN mkdir -p /app/uploads

RUN chmod +x docker-entrypoint.sh

EXPOSE 8000

ENTRYPOINT ["./docker-entrypoint.sh"]
