FROM postgres:16@sha256:2586e2a95d1c9b31cb2967feb562948f7d364854453d703039b6efa45fe48417
ENV NEXT_TELEMETRY_DISABLED=1 PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HOME=/tmp
RUN apt-get update && apt-get install -y --no-install-recommends python3-venv nodejs npm chromium && python3 -m venv /opt/python && /opt/python/bin/pip install --no-cache-dir Django==5.2.11 psycopg==3.2.12 && rm -rf /var/lib/apt/lists/*
ENV PATH=/opt/python/bin:$PATH
WORKDIR /opt/lab
RUN npm install --no-audit --no-fund --save-exact next@15.5.31 react@19.2.4 react-dom@19.2.4 playwright-core@1.66.1 && npm cache clean --force
USER 999:999
WORKDIR /tmp
ENTRYPOINT []
CMD ["node","--version"]
