# Usa una imagen base con Node.js (recomendado Alpine para eficiencia)
FROM node:20-alpine

# Establece el directorio de trabajo dentro del contenedor
WORKDIR /app

# Habilita Yarn (si prefieres npm, omite esta línea)
RUN corepack enable

# Copia los archivos de configuración de dependencias (para cachear eficientemente)
COPY package.json yarn.lock ./

# Instala las dependencias (usando --frozen-lockfile para consistencia)
RUN yarn install --frozen-lockfile

# Copia el resto del código fuente al contenedor
COPY . .

# Expone el puerto que usa Next.js (3000 por defecto)
EXPOSE 3000

# Comando para desarrollo (hot-reload activado)
CMD ["yarn", "dev"]
