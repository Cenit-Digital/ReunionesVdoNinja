# language: es
Característica: Verificación de cambios para la sala de reuniones
  Escenario: Cambio cubierto de documentación
    Dado un pull request que modifica solo el README
    Cuando GitHub Actions selecciona las comprobaciones
    Entonces se ejecutan lint, secretos y las pruebas rápidas sin construir imágenes

  Escenario: Cambio de señalización o integración
    Dado un cambio de señalización, un push a main o la ejecución nocturna
    Cuando se verifica la sala
    Entonces se construyen las dos imágenes y se comprueban su arranque, los medios y el escaneo de seguridad

  Escenario: La noche valida sin publicar
    Dada una ejecución nocturna en main
    Cuando pasan los controles de las imágenes
    Entonces se omite la publicación en GHCR

  Escenario: Fallo y recuperación de un control en main
    Dado el resultado del arnés, de Imagen o de Diseño (Impeccable) en main
    Cuando el control falla y después se recupera
    Entonces el observador abre y cierra la incidencia de ese mismo workflow
