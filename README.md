# ChatGPT History Cleaner

Utilidad no oficial para revisar y eliminar individualmente conversaciones ordinarias del historial de ChatGPT desde la consola del navegador. La prioridad es no afectar a chats archivados, proyectos ni archivos.

> Aviso: eliminar conversaciones es irreversible. La interfaz puede cambiar y este proyecto no garantiza riesgo cero ni que se cargue todo el historial. No está afiliado a OpenAI. Si necesitas garantía absoluta, utiliza el procedimiento manual.

## Uso en Firefox (Windows)

1. Abre ChatGPT en español, abre el chat ordinario que quieras conservar y mantén cerrados los proyectos, el buscador y el gestor de archivados.
2. Pulsa Ctrl + Mayús + K. Revisa el contenido de `cleaner.js` antes de ejecutarlo.
3. Copia el script completo a la consola. Por defecto `MODE = "simulate"`: desplaza el historial, abre y cierra los menús de acciones y muestra un resumen sin borrar nada.
4. Si el resultado es correcto, cambia `MODE` a `"delete"` en una copia local (no publiques tus identificadores). El script repetirá la simulación.
5. Cuando aparezca la ventana de confirmación, revisa el resultado y escribe exactamente `ELIMINAR N` con el número mostrado, o cancela. No interactúes con otros menús mientras se ejecuta.

El chat abierto al iniciar el script se protege automáticamente si su ruta es ordinaria. También puedes añadir identificadores a `PROTECTED_IDS` en tu copia local. Por defecto el modo de borrado exige al menos un chat protegido. No incluyas identificadores de tu cuenta en los commits. El modo de simulación no requiere ninguno.

Para detener el script, ejecuta `detenerLimpiezaChats()` en la consola. Una eliminación ya iniciada no se puede revertir; un error durante ella puede dejar un resultado incierto. Ante un error, revisa el resumen y cancela cualquier diálogo abierto sin confirmar una eliminación. No reintentes a ciegas.

## Límites deliberados

- Solo enlaces ordinarios `/c/<uuid>` del historial lateral; los enlaces de GPTs y proyectos quedan excluidos.
- Exige un menú inequívoco con «Archivar», no «Desarchivar», y «Mover a un proyecto». Verifica de nuevo antes de borrar.
- No usa «Eliminar todos los chats», API privadas, credenciales, almacenamiento persistente ni peticiones externas propias.
- Verifica ambas representaciones de la casilla de archivos y nunca la pulsa. Si no puede comprobar el estado, se detiene.
- Comprueba que cada diálogo corresponde al menú seleccionado; cuando la interfaz anuncia un título, rechaza un título explícito distinto.
- No gestiona tareas, memorias o ajustes. Borrar un chat sí puede pausar tareas vinculadas y eliminar contexto del historial.
- No se puede verificar de forma independiente que el archivo completo permanece intacto ni que todo el historial ha cargado.
- Un cambio de idioma, selector, virtualización o estructura puede causar una parada conservadora. La ausencia de un enlace únicamente confirma su desaparición del historial local, no una auditoría de servidor.

El diseño deriva de una prueba manual en Firefox con interfaz española; esta versión generalizada no ha sido probada de extremo a extremo en una sesión real. No contiene rutas ni identificadores personales de aquella prueba.

## Desarrollo

No hay dependencias de npm. Con Node.js 18 o posterior:

```bash
npm test
node --check cleaner.js
```

Las pruebas cubren rutas, menú de archivado, estado de casillas y reconocimiento de diálogos. No simulan React ni comprueban eliminaciones reales.

## Publicación en GitHub

Crea un repositorio vacío en tu cuenta y descomprime el proyecto. Desde su carpeta:

```bash
git init
git add .
git commit -m "Initial release of ChatGPT History Cleaner"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/chatgpt-history-cleaner.git
git push -u origin main
```

Sustituye `TU_USUARIO` por tu nombre de GitHub. Mantén el repositorio privado mientras lo revisas. El proyecto no incluye una licencia: elige una antes de ofrecer permisos de reutilización pública.
