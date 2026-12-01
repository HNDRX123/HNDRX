async function cerrarSesion() {
    try {
        await fetch("../modelo/cerrarSesion.php", { method: "POST" });
    } catch (error) {
        console.error("Error al cerrar sesión:", error);
    } finally {
        localStorage.clear();
        window.location.href = "Login.html";
    }
}

async function sincronizarPerfilAsociado() {
    try {
        const res = await fetch("../modelo/gestionarAsociados.php?perfil=1", {
            headers: {
                "Accept": "application/json",
                "X-Requested-With": "XMLHttpRequest",
                "X-User-Role": localStorage.getItem("rol") || "asociado",
                "X-User-Document": localStorage.getItem("documento") || ""
            }
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!data.success || !data.perfil) return;

        const p = data.perfil;
        const nombreCompleto = `${p.nombres || ""} ${p.apellidos || ""}`.trim();
        if (nombreCompleto) {
            localStorage.setItem("nombre", nombreCompleto);
            const nombreUsuarioEl = document.getElementById("nombreUsuario");
            if (nombreUsuarioEl) nombreUsuarioEl.textContent = nombreCompleto;
            const perfilNombreEl = document.getElementById("perfilNombre");
            if (perfilNombreEl) perfilNombreEl.textContent = "Nombre: " + nombreCompleto;
        }
        if (p.documento) {
            localStorage.setItem("documento", String(p.documento));
            const perfilDocEl = document.getElementById("perfilDoc");
            if (perfilDocEl) perfilDocEl.textContent = "Documento: " + p.documento;
        }
        if (p.email) {
            localStorage.setItem("email", p.email);
            const perfilEmailEl = document.getElementById("perfilEmail");
            if (perfilEmailEl) perfilEmailEl.textContent = "Correo: " + p.email;
        }
        const perfilTelEl = document.getElementById("perfilTelefono");
        if (perfilTelEl) perfilTelEl.textContent = "Teléfono: " + (p.telefono || "-");
        const perfilCiudadEl = document.getElementById("perfilCiudad");
        if (perfilCiudadEl) perfilCiudadEl.textContent = "Ciudad: " + (p.ciudad || "-");
    } catch (error) {
        console.error("No se pudo sincronizar el perfil:", error);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const sesionActiva = localStorage.getItem("logueado") === "true" || localStorage.getItem("logeado") === "true";
    if (!sesionActiva) {
        window.location.href = "Login.html";
        return;
    }

    const nombre = localStorage.getItem("nombre");
    const rol = (localStorage.getItem("rol") || "asociado").toLowerCase().trim();
    const email = localStorage.getItem("email");
    const documento = localStorage.getItem("documento");

    const nombreUsuarioEl = document.getElementById("nombreUsuario");
    if (nombreUsuarioEl) {
        nombreUsuarioEl.textContent = nombre || "Usuario";
    }

    const badgeRolEl = document.getElementById("badgeRol");
    const esAdmin = (rol === "admin" || rol === "administrador");
    if (badgeRolEl) {
        if (esAdmin) {
            badgeRolEl.textContent = "Administrador";
            badgeRolEl.className = "badge bg-warning text-dark me-2";
        } else {
            badgeRolEl.textContent = "Asociado";
            badgeRolEl.className = "badge bg-info text-dark me-2";
        }
    }

    const seccionAdmin = document.getElementById("seccionAdministrador");
    const seccionAsociado = document.getElementById("seccionAsociado");
    const esAsociado = !esAdmin;

    if (seccionAdmin) seccionAdmin.classList.toggle("d-none", esAsociado);
    if (seccionAsociado) seccionAsociado.classList.toggle("d-none", !esAsociado);

    const perfilNombreEl = document.getElementById("perfilNombre");
    if (perfilNombreEl && nombre) perfilNombreEl.textContent = "Nombre: " + nombre;

    const perfilDocEl = document.getElementById("perfilDoc");
    if (perfilDocEl && documento) perfilDocEl.textContent = "Documento: " + documento;

    const perfilEmailEl = document.getElementById("perfilEmail");
    if (perfilEmailEl && email) perfilEmailEl.textContent = "Correo: " + email;

    if (esAsociado) {
        sincronizarPerfilAsociado();
    }

    const btnSalir = document.getElementById("btnSalir");
    if (btnSalir) btnSalir.addEventListener("click", cerrarSesion);
});