FROM python:3.13-slim
RUN useradd --create-home bot && mkdir /runs && chown bot /runs
WORKDIR /app
COPY config config
COPY tradebot tradebot
USER bot
ENV PYTHONUNBUFFERED=1
HEALTHCHECK --interval=2m --start-period=2m CMD ["python", "-m", "tradebot", "--runs", "/runs", "status"]
ENTRYPOINT ["python", "-m", "tradebot", "--config", "config/daily.toml", "--runs", "/runs"]
CMD ["paper", "--host", "0.0.0.0"]
