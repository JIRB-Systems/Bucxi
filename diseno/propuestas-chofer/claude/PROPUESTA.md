# Rediseño de la app del chofer (propuesta de Claude)

## La dirección, en una frase

**El rótulo del bus, visto desde adentro: arriba lo que hay que leer, abajo lo que hay que tocar, y el mapa libre en el medio.**

El pasajero ya ve cada bus como un rótulo: destino en el color de la línea y números grandes. El chofer ve ese mismo rótulo desde su asiento. Parado, la cabecera se enciende en el color de la ruta. Manejando, dice la próxima parada y cuánto falta, en letra que se lee a 60 cm.

Tres decisiones sostienen el resto:

1. **Nada flota sobre lo que importa.** Antes había barra, chips, tarjeta, seis botones y avisos sueltos sobre el mapa, y se tapaban entre sí. Ahora cada pieza tiene su lugar en una columna. Sobre el mapa solo quedan el SOS, la velocidad y dos botones de cámara.
2. **El estado se nota sin buscarlo.** "En vivo" es una línea tranquila. Cuando nadie recibe el bus, la franja se llena entera: ámbar en pausa o buscando el GPS, roja y más alta sin señal.
3. **El rojo se reserva.** Solo es SOS, sin señal y errores (por ejemplo, un boleto no válido). Antes "Terminar ruta" era tan rojo como la emergencia.

## Dónde mirar

| Carpeta | Qué hay |
|---|---|
| `antes/` | La app actual, 32 pantallas |
| `despues/` | La propuesta en modo noche, con los mismos nombres |
| `despues-dia/` | Las pantallas principales en modo día |

Para comparar rápido: `02`, `04`, `05`, `06`, `12` y `20`. Los datos de las capturas son inventados para la prueba y no salen de ninguna cuenta. `47`, `51` y `52` son estados extra, sin su "antes".

## Referencias

Leí la documentación y los artículos; no entré a esas apps con una cuenta.

- **Google, Design for Driving** ([tamaños](https://developers.google.com/cars/design/android-auto/design-system/sizing), [principios visuales](https://developers.google.com/cars/design/design-foundations/visual-principles)): objetivos de 76 dp, texto principal de 32 y secundario de 24. De ahí salen el tamaño del rótulo, el SOS de 80 px y las teclas de 62 a 68.
- **Uber, app del conductor** ([Uber Design](https://medium.com/uber-design/designing-a-partner-centric-experience-d9900e6511dc), [Fast Company](https://fastcompany.com/90171157/ubers-quest-to-redesign-its-toxic-relationship-with-drivers)): una sola acción dominante y el estado de conexión siempre a la vista.
- **TransLoc** ([driver app](https://transloc.com/blog/driver-app/)) y **Swiftly Onboard** ([artículo](https://www.goswift.ly/blog/onboard-app-reliable-service)): el chofer de bus necesita la próxima parada y cómo va, no indicaciones giro a giro.
- **La app del pasajero de Buxci**: neutros, insignia de ruta, placa y Oswald.

Busqué también en 21st.dev y solo aparecieron webs de viajes, que no servían. MotionSites, Unsection y 60fps pedían iniciar sesión y no los usé. No gasté créditos.

## Qué cambió y por qué

### Manejando
- **Próxima parada arriba, en Oswald de 29 px, y la distancia en 62 px.** Estaba abajo en 16 px, lejos de la vista del camino. Los metros van de 10 en 10 para que la cifra no baile.
- **Avance del recorrido** ("Parada 2 de 5", la que sigue y una barra del color de la línea). Son datos que la app ya tenía.
- **Sin señal es una franja roja con "SIN SEÑAL".** Antes era un chip chico y apagado, fácil de no ver.
- **"Buscando el GPS" es un estado propio.** La app decía "Transmitiendo en vivo" aunque el GPS no hubiera dado ninguna posición.
- **Velocidad y desvío son bandas ámbar fijas.** Las anteriores titilaban y a ratos bajaban a menos de la mitad de opacidad. El disco de velocidad también se pone ámbar.
- **Teclas con nombre** (Bus lleno, Escanear, Incidente, Menú) de 62 px o más. Eran íconos de 42 px sin texto. "Va lleno" queda ámbar entera, y Escanear muestra cuántos boletos van.
- **SOS de 80 px, solo a la izquierda, dice "SOS" y "Mantené".** Sigue siendo mantener presionado, el mismo tiempo. El avance se ve arriba, porque sobre el botón lo tapa el dedo. No se esconde nunca, tampoco con el mapa solo.
- **La ruta en el mapa es más gruesa y con borde neutro**, para que una línea amarilla se vea sobre un mapa claro.

### Parado
- **Una acción verde a todo el ancho: "Iniciar ruta".**
- **"Antes de salir"**: cuatro filas de 64 px y un botón que dice "Faltan 2". Antes dejaba tocar "Iniciar" y después retaba.
- **"Viaje completado"**: tres cifras grandes. Si no hubo señal para cerrarlo, lo dice ahí mismo.
- **Escáner**: la pantalla entera se pone verde o roja, con ícono y palabra, para no depender del color.
- **Listas**: fecha corta, duración y kilómetros. Si falla la carga dice "No se pudieron cargar tus viajes", con Reintentar. Antes decía que no tenías viajes. Los mensajes sin leer se marcan "Nuevo".
- **Diálogos** con botones de 60 px y la acción principal clara. Varios salían con el azul de fábrica de Ionic y las dos opciones iguales.

### Modo día y noche
La app del chofer era solo oscura. En el tablero, al sol, la letra oscura sobre blanco se lee mejor; de noche una pantalla blanca encandila. En **Automática** (de fábrica) cambia según la altura del sol donde está el bus: es un cálculo, sin permisos ni internet. El chofer puede fijar Día o Noche en el menú. Es solo de esta pantalla y no toca el modo del pasajero.

### Formatos
- **Horizontal**: lectura a la izquierda, mapa al medio, teclas a la derecha.
- **Escritorio**: una columna con el viaje y el perfil, y el mapa al lado.
- Son las mismas piezas reacomodadas. Antes el viaje estaba dibujado dos veces en el código.

## Lo que no toqué a propósito

- Inicio, fin y pausa del viaje, GPS, GPS de fondo, cola sin conexión, envíos y llamadas a Supabase. En el `.ts` cambié textos, estados de vista, tema y estilo del mapa. En las funciones de cerrar el viaje y cargar listas solo agregué marcas para mostrar el error.
- `variables.scss`, sin cambios. En `global.scss` solo agregué una línea que importa `theme/chofer.scss`, con clases que usa únicamente el chofer.
- **"Terminar ruta" sigue terminando con un toque.** Recomiendo pedir confirmación, pero cambia cómo funciona el viaje y es decisión tuya.
- La distancia a la próxima parada se calcula igual que antes.
- `buxi-app/android`, la base de datos y el resto de las apps.

## Comprobado

| Control | Resultado |
|---|---|
| `ng build` | Sin errores ni avisos de presupuesto. La hoja más grande pesa 5,5 kB; antes la principal pasaba los 20 |
| `ng lint` | 99 problemas, los mismos de antes; ninguno nuevo |
| Pruebas | 114 de 114 (110 que había y 4 del modo día/noche) |
| Contraste | Medido en las pantallas capturadas: 7:1 o más en lo que se lee manejando, 4,5:1 en el resto. El texto escrito sobre el mapa no entra en la medición |
| Botones | 56 px o más en los controles de manejo, 44 o más en el resto |

## Riesgos y lo que falta probar

- **No se probó en un Android real ni en el emulador**, tampoco el GPS de fondo ni una cuenta real. Todo se vio en Brave con datos simulados.
- **Al sol, en un tablero**: el contraste está calculado, pero falta verlo en un bus.
- **Botón Atrás de Android** con "Antes de salir" y "Viaje completado": ahora son diálogos nativos del navegador. Hay que confirmar que Atrás los cierre y no saque de la app.
- **Barra de estado de Android** (hora y batería): en modo día sus íconos podrían quedar claros sobre blanco. El arreglo está en la parte nativa, que no se tocaba.
- **Cambio de día a noche en pleno viaje**: vuelve a bajar el estilo del mapa. Se probó a mano y la ruta y el bus reaparecen. Sin señal, el mapa espera a que vuelva.
- **Nombres de parada muy largos** se cortan a dos líneas.
- **En un teléfono de 360 px** el nombre de la parada que viene después puede cortarse con puntos suspensivos.
