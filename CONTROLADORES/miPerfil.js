let perfilActual = null;

function mostrarAlertaPerfil(tipo, mensaje) {
    const alerta = document.getElementById("alertaPerfil");
    if (!alerta) return;

    alerta.className = `alert alert-${tipo} alert-dismissible fade show mb-4`;
    alerta.replaceChildren();

    const icono = document.createElement("i");
    icono.className = tipo === "success" ? "bi bi-check-circle-fill me-2" : "bi bi-exclamation-triangle-fill me-2";

    const texto = document.createElement("span");
    texto.textContent = mensaje;

    const btnCerrar = document.createElement("button");
    btnCerrar.type = "button";
    btnCerrar.className = "btn-close";
    btnCerrar.setAttribute("aria-label", "Cerrar");
    btnCerrar.addEventListener("click", () => {
        alerta.className = "alert d-none mb-4";
    });

    alerta.append(icono, texto, btnCerrar);
    alerta.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function solicitarPerfilApi(metodo, datos) {
    const opciones = {
        method: metodo,
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-Requested-With": "XMLHttpRequest",
            "X-User-Role": localStorage.getItem("rol") || "asociado",
            "X-User-Document": localStorage.getItem("documento") || ""
        }
    };

    if (datos && metodo === "PUT") {
        opciones.body = JSON.stringify(datos);
    }

    const url = metodo === "GET"
        ? "../modelo/gestionarAsociados.php?perfil=1"
        : "../modelo/gestionarAsociados.php";

    const respuesta = await fetch(url, opciones);

    if (respuesta.status === 401) {
        window.location.href = "Login.html";
        return;
    }

    let resultado;
    try {
        resultado = await respuesta.json();
    } catch (e) {
        throw new Error("Respuesta inválida del servidor.");
    }

    if (!respuesta.ok || !resultado.success) {
        throw new Error(resultado.message || "Error al procesar el perfil.");
    }

    return resultado;
}

function renderizarPerfil(perfil) {
    if (!perfil) return;
    perfilActual = perfil;

    const nombreCompleto = `${perfil.nombres || ""} ${perfil.apellidos || ""}`.trim() || "Asociado";
    const rolTexto = (perfil.rol || "Asociado").toLowerCase() === "admin" ? "Administrador" : "Asociado";

    document.getElementById("resumenNombre").textContent = nombreCompleto;
    const badgeRol = document.getElementById("resumenRol");
    if (badgeRol) {
        badgeRol.textContent = rolTexto;
        badgeRol.className = rolTexto === "Administrador" ? "badge bg-warning text-dark" : "badge bg-success";
    }
    document.getElementById("resumenDocumento").textContent = perfil.documento || "-";
    document.getElementById("resumenEmail").textContent = perfil.email || "-";
    document.getElementById("resumenCiudad").textContent = perfil.ciudad || "-";

    document.getElementById("perfilDocumento").value = perfil.documento || "";
    document.getElementById("perfilNombres").value = perfil.nombres || "";
    document.getElementById("perfilApellidos").value = perfil.apellidos || "";
    document.getElementById("perfilFechaNacimiento").value = perfil.fechaNacimiento || "";
    document.getElementById("perfilGenero").value = perfil.genero || "Otro";
    document.getElementById("perfilDireccion").value = perfil.direccionResidencia || "";
    document.getElementById("perfilCiudad").value = perfil.ciudad || "";
    document.getElementById("perfilTelefono").value = perfil.telefono || "";
    document.getElementById("perfilEmail").value = perfil.email || "";

    localStorage.setItem("nombre", nombreCompleto);
    if (perfil.email) localStorage.setItem("email", perfil.email);
    if (perfil.documento) localStorage.setItem("documento", String(perfil.documento));
}

async function cargarMiPerfil() {
    try {
        const res = await solicitarPerfilApi("GET");
        if (res && res.perfil) {
            renderizarPerfil(res.perfil);
        }
    } catch (error) {
        mostrarAlertaPerfil("danger", "No se pudo cargar tu perfil: " + error.message);
    }
}

function obtenerDatosFormularioPerfil() {
    return {
        idAsociado: perfilActual ? perfilActual.idAsociado : undefined,
        nombres: document.getElementById("perfilNombres").value.trim(),
        apellidos: document.getElementById("perfilApellidos").value.trim(),
        fechaNacimiento: document.getElementById("perfilFechaNacimiento").value,
        genero: document.getElementById("perfilGenero").value,
        direccionResidencia: document.getElementById("perfilDireccion").value.trim(),
        ciudad: document.getElementById("perfilCiudad").value.trim(),
        telefono: document.getElementById("perfilTelefono").value.trim(),
        email: document.getElementById("perfilEmail").value.trim()
    };
}

document.addEventListener("DOMContentLoaded", () => {
    const sesionActiva = localStorage.getItem("logueado") === "true" || localStorage.getItem("logeado") === "true";
    if (!sesionActiva) {
        window.location.href = "Login.html";
        return;
    }

    cargarMiPerfil();

    const btnRecargar = document.getElementById("btnRecargarPerfil");
    if (btnRecargar) {
        btnRecargar.addEventListener("click", cargarMiPerfil);
    }

    const btnRestablecer = document.getElementById("btnRestablecerPerfil");
    if (btnRestablecer) {
        btnRestablecer.addEventListener("click", () => {
            if (perfilActual) {
                renderizarPerfil(perfilActual);
                document.getElementById("formMiPerfil")?.classList.remove("was-validated");
            }
        });
    }

    document.querySelectorAll(".btn-toggle-pwd").forEach((btn) => {
        btn.addEventListener("click", () => {
            const targetId = btn.getAttribute("data-target");
            const input = targetId ? document.getElementById(targetId) : null;
            if (!input) return;
            const mostrar = input.type === "password";
            input.type = mostrar ? "text" : "password";
            btn.innerHTML = mostrar ? '<i class="bi bi-eye-slash"></i>' : '<i class="bi bi-eye"></i>';
        });
    });

    const formPerfil = document.getElementById("formMiPerfil");
    if (formPerfil) {
        formPerfil.addEventListener("submit", async function (e) {
            e.preventDefault();
            if (!this.checkValidity()) {
                e.stopPropagation();
                this.classList.add("was-validated");
                return;
            }

            const btnGuardar = document.getElementById("btnGuardarPerfil");
            if (btnGuardar) btnGuardar.disabled = true;

            try {
                const datos = obtenerDatosFormularioPerfil();
                const res = await solicitarPerfilApi("PUT", datos);
                if (res && res.perfil) {
                    renderizarPerfil(res.perfil);
                }
                this.classList.remove("was-validated");
                mostrarAlertaPerfil("success", res.message || "Perfil actualizado correctamente.");
            } catch (error) {
                mostrarAlertaPerfil("danger", error.message || "Error al guardar los cambios del perfil.");
            } finally {
                if (btnGuardar) btnGuardar.disabled = false;
            }
        });
    }

    const formPassword = document.getElementById("formCambiarPassword");
    if (formPassword) {
        formPassword.addEventListener("submit", async function (e) {
            e.preventDefault();

            const passwordActual = document.getElementById("passwordActual").value;
            const nuevaPassword = document.getElementById("nuevaPassword").value;
            const confirmarPassword = document.getElementById("confirmarNuevaPassword").value;

            if (!this.checkValidity()) {
                e.stopPropagation();
                this.classList.add("was-validated");
                return;
            }

            if (nuevaPassword.length < 8) {
                mostrarAlertaPerfil("danger", "La nueva contraseña debe tener al menos 8 caracteres.");
                return;
            }

            if (nuevaPassword !== confirmarPassword) {
                mostrarAlertaPerfil("danger", "La confirmación de la nueva contraseña no coincide.");
                return;
            }

            const btnPwd = document.getElementById("btnGuardarPassword");
            if (btnPwd) btnPwd.disabled = true;

            try {
                const datos = {
                    ...obtenerDatosFormularioPerfil(),
                    passwordActual,
                    nuevaPassword,
                    confirmarPassword
                };
                const res = await solicitarPerfilApi("PUT", datos);
                if (res && res.perfil) {
                    renderizarPerfil(res.perfil);
                }
                this.reset();
                this.classList.remove("was-validated");
                mostrarAlertaPerfil("success", res.message || "Contraseña actualizada correctamente.");
            } catch (error) {
                mostrarAlertaPerfil("danger", error.message || "No se pudo actualizar la contraseña.");
            } finally {
                if (btnPwd) btnPwd.disabled = false;
            }
        });
    }
});
