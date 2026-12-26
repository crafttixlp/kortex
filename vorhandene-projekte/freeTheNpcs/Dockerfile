# Kleinfeld-Kern als Container. Keine Fremdpakete nötig, nur Node.
FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY tools ./tools
ENV BRUECKE_HOST=0.0.0.0 SPIELSTAND=/daten/spielstand.json
RUN mkdir /daten && chown node:node /daten
VOLUME /daten
EXPOSE 8765
USER node
CMD ["node", "tools/bruecke.js"]
