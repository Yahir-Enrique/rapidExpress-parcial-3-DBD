# RapidExpress API (Parcial 3 PBD)
Emely Muñoz & Yahir Romero
## Ejecución local

1. `npm install`
2. En `.env` configura `MONGODB_URI` y `DB_NAME` para MongoDB Atlas.
3. Ejecuta `npm start` y abre http://localhost:3001.

## Ejecución con Docker

Requiere Docker Compose y un archivo `.env` con `MONGODB_URI` y `DB_NAME`.
Desde la carpeta del proyecto ejecuta:

```sh
docker compose up --build
```

Abre http://localhost:3001. Para detener el contenedor, ejecuta
`docker compose down`.

Endpoints: /api/clientes, /api/repartidores, /api/envios (CRUD) y /api/busquedas/* (5 búsquedas).
