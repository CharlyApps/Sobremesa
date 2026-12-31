# Sobremesa · Edición Familia

Juego de conversación en español para 2 a 25 personas. Cada quien usa su celular. El anfitrión crea una sala e invita con el QR, el enlace o el código de cuatro letras.

## Cómo jugar

1. El anfitrión inicia la partida. Los turnos siguen el orden de llegada.
2. Cada persona saca una tarjeta y puede cambiarla cuantas veces quiera. La pregunta se ve en todos los celulares.
3. Quien tiene el turno contesta en voz alta y toca **Ya respondí**. Cada participante responde una sola vez por ronda. Si alguien se suma durante la partida, participa desde la ronda siguiente.
4. Al terminar la vuelta, la siguiente ronda comienza automáticamente. El anfitrión puede terminar la partida y volver a jugar con la misma sala.

Se mezclan los cuatro temas de las 100 tarjetas. Tanto las tarjetas respondidas como las descartadas quedan fuera hasta agotar el mazo. La sala conserva el mazo al volver a jugar. No hay puntos ni límite de rondas.

## Desarrollo

Usa Node.js 22.12 o posterior y npm.

```sh
npm ci
npm run dev -- --host
```

Para probar con varios celulares, conéctalos a la misma red wifi y usa la dirección local que imprime Vite. Si abres la página en localhost durante el desarrollo, las invitaciones usan la dirección de la red local cuando está disponible. También puedes probar en pestañas independientes.

```sh
npm test
npm run build
npm run preview
```

El desarrollo y la vista previa guardan las salas en memoria hasta reiniciar el proceso. Las pruebas incluyen la función de Netlify con el emulador de Blobs y un directorio temporal.

## Netlify

El sitio está configurado en `netlify.toml`. Para desplegar, conecta la raíz del proyecto desde Netlify con el comando `npm run build`, la carpeta de publicación `dist` y las funciones en `netlify/functions`. La función `/api/room` es necesaria para el multijugador. Una publicación limitada a los archivos estáticos de `dist` omitiría la función.

Netlify Blobs guarda el estado en `sobremesa-rooms`. La función valida las acciones y utiliza lecturas de consistencia fuerte y escrituras condicionales para evitar que dos cambios simultáneos se sobrescriban. El código de partida está en `shared/game.js` y las preguntas en `shared/deck.js`.

Los nombres, las sesiones, los turnos y las referencias de tarjetas forman parte del estado de la sala. Las respuestas son orales y no se almacenan. Las salas caducan tras 24 horas sin actividad. Sus datos en Blobs pueden permanecer hasta que se reutilice el código.

La sesión de cada jugador se conserva en la pestaña al recargar. Si el anfitrión elige salir, otra persona pasa a organizar. Si se desconecta sin salir, después de 90 segundos sin actividad otro dispositivo activo puede tomar el control. Desde la lista de personas se puede retirar a quien ya se fue. Si queda una sola persona durante la partida, la sala vuelve a la espera.
