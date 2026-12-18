/*
 * ChatGPT History Cleaner — browser console utility.
 * Default: dry run. No private APIs, tokens, external requests or storage.
 */
(() => {
    "use strict";

    // Edit only after reviewing a successful simulation.
    const MODE = "simulate"; // "simulate" | "delete"
    const PROTECTED_IDS = []; // Optional: IDs to protect, local only.
    const ALLOW_NO_PROTECTED_CHAT = false;

    const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
    const FILE_LABEL = "Eliminar también los archivos subidos o creados en este chat";

    function chatId(path) {
        const match = /^\/c\/([^/]+)\/?$/.exec(path);
        return match && UUID.test(match[1]) ? match[1].toLowerCase() : null;
    }

    function eligibleMenu(labels) {
        return labels.some(t => /^Archivar(?:\s*A)?$/.test(t)) &&
            !labels.some(t => /desarchivar/i.test(t)) &&
            labels.includes("Mover a un proyecto") &&
            labels.filter(t => t === "Eliminar").length === 1;
    }

    function filesAreSafe(states, labelPresent) {
        if (states.length === 0) return !labelPresent;
        if (states.length !== 2 || !labelPresent) return false;
        const buttons = states.filter(s => s.kind === "button");
        const inputs = states.filter(s => s.kind === "input");
        return buttons.length === 1 && inputs.length === 1 &&
            buttons[0].label === FILE_LABEL &&
            buttons[0].ariaChecked === "false" &&
            buttons[0].dataState === "unchecked" &&
            inputs[0].label === FILE_LABEL &&
            inputs[0].checked === false &&
            inputs[0].indeterminate === false;
    }

    function dialogMatches(content, title) {
        if (!content.startsWith("¿Eliminar chat?") ||
            !content.includes("Esta acción no se puede deshacer.")) return false;
        const announced = content.match(/Se eliminará (.*?) de forma permanente\./);
        // Some dialogs have no chat title; the preceding menu is still bound
        // to the exact conversation. Reject an explicitly different title.
        return !announced || announced[1] === title ||
            announced[1] === "este chat" || announced[1] === "la conversación";
    }

    // Pure guards can be tested locally without a browser.
    if (typeof module !== "undefined" && module.exports &&
        typeof window === "undefined") {
        module.exports = { chatId, eligibleMenu, filesAreSafe, dialogMatches, FILE_LABEL };
        return;
    }

    async function run() {
        const candidates = new Map(), verified = [], deleted = [], skipped = [], errors = [];
        let stopped = false, pending = null, scroller, originalScroll;
        const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
        const text = el => el.textContent.replace(/\s+/g, " ").trim();
        const visible = el => el.getClientRects().length > 0 &&
            getComputedStyle(el).visibility !== "hidden";
        const menus = () => [...document.querySelectorAll('[role="menu"]')].filter(visible);
        const dialogs = () => [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].filter(visible);
        const check = (condition, message = "Operacion detenida.") => {
            if (stopped) throw new Error("Detenido por el usuario.");
            if (!condition) throw new Error(message);
        };
        async function wait(fn, message, timeout = 4000) {
            const start = Date.now();
            while (Date.now() - start < timeout) {
                check(true);
                const result = fn();
                if (result) return result;
                await sleep(100);
            }
            throw new Error(message);
        }

        if (Object.prototype.hasOwnProperty.call(window, "detenerLimpiezaChats")) {
            console.error("Ya hay un proceso activo o un nombre en uso.");
            return;
        }
        window.detenerLimpiezaChats = () => { stopped = true; };

        try {
            check(location.hostname === "chatgpt.com" && location.protocol === "https:",
                "Dominio incorrecto.");
            check(["simulate", "delete"].includes(MODE), "Modo desconocido.");
            check(PROTECTED_IDS.every(id => typeof id === "string" && UUID.test(id)),
                "Identificador protegido no valido.");
            const protectedIds = new Set(PROTECTED_IDS.map(id => id.toLowerCase()));
            const currentId = chatId(location.pathname);
            if (currentId) protectedIds.add(currentId);
            check(MODE !== "delete" || protectedIds.size || ALLOW_NO_PROTECTED_CHAT,
                "Abre el chat que quieras conservar o configura PROTECTED_IDS.");
            check(!menus().length && !dialogs().length, "Cierra menus y dialogos.");

            const navs = document.querySelectorAll('nav[aria-label="Historial de chats"]');
            check(navs.length === 1, "Historial no reconocido.");
            const nav = navs[0];

            function links() {
                check(nav.isConnected, "El historial ha cambiado.");
                return [...nav.querySelectorAll("a[href]")].filter(a =>
                    a.origin === location.origin && chatId(a.pathname) && visible(a));
            }
            function scan() {
                for (const a of links()) {
                    const id = chatId(a.pathname), title = text(a);
                    check(title, "Titulo vacio.");
                    candidates.set(id, { id, title });
                }
            }
            function locate(id) {
                const matches = links().filter(a => chatId(a.pathname) === id);
                check(matches.length === 1, "Conversacion no identificada: " + id);
                return matches[0];
            }
            function trigger(link) {
                for (let row = link.parentElement; row && row !== nav; row = row.parentElement) {
                    const anchors = row.querySelectorAll("a[href]");
                    const buttons = row.querySelectorAll('button[aria-label="Acciones del chat"][aria-haspopup="menu"]');
                    if (anchors.length === 1 && anchors[0] === link && buttons.length === 1) {
                        check(!row.closest('[data-project-id], [data-testid*="project" i]'),
                            "Posible conversacion de proyecto.");
                        return buttons[0];
                    }
                }
                throw new Error("Menu no asociado a una unica conversacion.");
            }
            async function open(id) {
                check(!protectedIds.has(id) && candidates.has(id), "Chat protegido o no autorizado.");
                check(!menus().length && !dialogs().length, "Hay otro menu o dialogo abierto.");
                const link = locate(id);
                link.scrollIntoView({ block: "nearest" });
                const button = trigger(link);
                check(!button.disabled && button.getAttribute("aria-expanded") !== "true", "Boton inesperado.");
                button.click();
                await sleep(350);
                check(true);
                if (!menus().length && button.getAttribute("aria-expanded") !== "true") {
                    button.dispatchEvent(new PointerEvent("pointerdown", {
                        bubbles: true, cancelable: true, button: 0, pointerType: "mouse", isPrimary: true
                    }));
                }
                const menu = await wait(() => menus().length === 1 && menus()[0], "Menu no reconocido.");
                check(button.getAttribute("aria-expanded") === "true" && trigger(locate(id)) === button,
                    "Asociacion del menu incorrecta.");
                const control = button.getAttribute("aria-controls");
                if (control) check(control === menu.id, "Identificador de menu incorrecto.");
                const items = [...menu.querySelectorAll('[role="menuitem"]')].filter(visible);
                check(eligibleMenu(items.map(text)), "No se puede verificar que el chat no este archivado.");
                const remove = items.find(item => text(item) === "Eliminar");
                check(remove.getAttribute("aria-disabled") !== "true", "Eliminar deshabilitado.");
                return { menu, remove };
            }
            async function close(menu) {
                menu.dispatchEvent(new KeyboardEvent("keydown", {
                    key: "Escape", code: "Escape", bubbles: true, cancelable: true
                }));
                await wait(() => !menus().length, "No se pudo cerrar el menu.");
            }
            function verifyFiles(dialog) {
                const boxes = [...dialog.querySelectorAll('input[type="checkbox"], [role="checkbox"]')];
                const states = boxes.map(box => ({
                    kind: box.tagName === "BUTTON" && box.getAttribute("role") === "checkbox"
                        ? "button" : box instanceof HTMLInputElement && box.type === "checkbox" ? "input" : "unknown",
                    label: text(box.parentElement),
                    ariaChecked: box.getAttribute("aria-checked"),
                    dataState: box.getAttribute("data-state"),
                    checked: box.checked,
                    indeterminate: box.indeterminate
                }));
                check(filesAreSafe(states, text(dialog).includes(FILE_LABEL)),
                    "No se puede garantizar la proteccion de archivos.");
            }

            // Phase 1: load the ordinary history, including lazy-loaded items.
            scan();
            const initial = links();
            if (!initial.length) {
                console.log("No hay chats ordinarios reconocidos.");
                return;
            }
            scroller = initial[0].parentElement;
            while (scroller) {
                if (/auto|scroll/.test(getComputedStyle(scroller).overflowY) &&
                    initial.every(a => scroller.contains(a))) break;
                scroller = scroller.parentElement;
            }
            check(scroller, "Area de desplazamiento desconocida.");
            originalScroll = scroller.scrollTop;
            scroller.scrollTop = 0;
            await sleep(1000);
            let stable = 0;
            for (let i = 0; i < 1000; i++) {
                check(true);
                const count = candidates.size, height = scroller.scrollHeight;
                scroller.scrollTop += Math.max(100, scroller.clientHeight * 0.8);
                await sleep(750);
                scan();
                const bottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 3;
                stable = bottom && count === candidates.size && height === scroller.scrollHeight ? stable + 1 : 0;
                if (stable >= 8) break;
            }
            check(stable >= 8, "No se ha confirmado el final del desplazamiento.");

            // Phase 2: inspect each menu; no destructive actions in this phase.
            for (const chat of candidates.values()) {
                check(true);
                if (protectedIds.has(chat.id)) {
                    skipped.push({ ...chat, reason: "Protegido" });
                    continue;
                }
                const { menu } = await open(chat.id);
                await close(menu);
                verified.push(chat);
                console.log("Verificados:", verified.length);
            }
            console.table(verified.map(({ title }) => ({ title })));
            if (MODE === "simulate" || !verified.length) return;

            // Phase 3: irreversible operation requires an exact typed confirmation.
            const phrase = "ELIMINAR " + verified.length;
            const answer = window.prompt(
                "SIMULACION COMPLETADA\n\nDetectados: " + candidates.size +
                "\nVerificados: " + verified.length + "\nProtegidos: " + skipped.length +
                "\n\nLa eliminacion es irreversible y puede pausar tareas vinculadas." +
                "\nEscribe exactamente: " + phrase
            );
            if (answer !== phrase) {
                console.warn("Cancelado sin eliminar nada.");
                return;
            }

            // Phase 4: repeat verification immediately before every deletion.
            for (const chat of verified) {
                check(!protectedIds.has(chat.id), "Chat protegido.");
                const { remove } = await open(chat.id);
                check(true);
                const beforeAlerts = new Set([...document.querySelectorAll('[role="alert"]')].filter(visible));
                remove.click();
                const dialog = await wait(() => dialogs().length === 1 && dialogs()[0],
                    "Dialogo de confirmacion no reconocido.");
                check(!menus().length && dialogMatches(text(dialog), chat.title), "Dialogo inesperado.");
                const buttons = [...dialog.querySelectorAll("button")].filter(visible);
                check(buttons.filter(b => text(b) === "Cancelar").length === 1, "Cancelar no reconocido.");
                const confirm = buttons.filter(b => /^(Eliminar|Eliminar chat|Eliminar conversación)$/.test(text(b)));
                check(confirm.length === 1 && !confirm[0].disabled &&
                    confirm[0].getAttribute("aria-disabled") !== "true", "Confirmacion desconocida.");
                verifyFiles(dialog);
                const before = new Set(links().map(a => chatId(a.pathname)));
                check(before.has(chat.id) && dialog.isConnected &&
                    dialogs().length === 1 && dialogs()[0] === dialog, "Identidad de chat o dialogo inesperada.");
                check(true);
                pending = chat;
                confirm[0].click();
                await wait(() => !dialogs().length && !links().some(a => chatId(a.pathname) === chat.id),
                    "No se pudo verificar la desaparicion del chat.", 8000);
                deleted.push(chat);
                pending = null;
                const after = new Set(links().map(a => chatId(a.pathname)));
                check([...before].every(id => id === chat.id || after.has(id)), "Desaparicion inesperada de otros chats.");
                const alerts = [...document.querySelectorAll('[role="alert"]')].filter(visible);
                check(!alerts.some(a => !beforeAlerts.has(a) && /error|no se pudo|algo sali[oó] mal/i.test(text(a))),
                    "La interfaz ha mostrado un error.");
                console.log("Eliminados:", deleted.length, "/", verified.length);
                await sleep(800);
            }
        } catch (error) {
            errors.push(error.message);
            console.error("PROCESO DETENIDO:", error.message);
        } finally {
            if (scroller?.isConnected && originalScroll !== undefined) scroller.scrollTop = originalScroll;
            console.log("===== RESUMEN FINAL =====");
            console.table({
                modo: MODE, detectados: candidates.size, verificados: verified.length,
                eliminados: deleted.length, protegidos: skipped.length, errores: errors.length
            });
            if (errors.length) console.table(errors);
            if (pending) console.warn("Resultado incierto:", pending.title);
            delete window.detenerLimpiezaChats;
        }
    }

    void run();
})();
