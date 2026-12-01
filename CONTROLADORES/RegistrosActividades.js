const listaActividades = document.getElementById("listaActividades");
let esAdministrador = false;
let actividades = [];
let modalEditarActividadInstance = null;
let modalInscritosInstance = null;

function mostrarMensajeTabla(tipo, mensaje) {
    const alerta = document.getElementById("alertaActividad");
    if (!alerta) return;
    alerta.className = `alert alert-${tipo} alert-dismissible fade show mb-3`;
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
        alerta.className = "alert d-none mb-3";
    });

    alerta.append(icono, texto, btnCerrar);
}

function formatearRecaudo(valor) {
    if (valor === null || valor === undefined || valor === "" || Number(valor) === 0) {
        return "Gratuito";
    }
    return Number(valor).toLocaleString("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0
    });
}

function crearCelda(texto) {
    const celda = document.createElement("td");
    celda.textContent = texto || "-";
    return celda;
}

async function solicitarApi(metodo, datos, query = "") {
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

    if (datos && (metodo === "POST" || metodo === "PUT" || metodo === "DELETE")) {
        opciones.body = JSON.stringify(datos);
    }

    const respuesta = await fetch(`../modelo/gestionarActividades.php${query}`, opciones);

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
        throw new Error(resultado.message || "Error en la solicitud.");
    }

    return resultado;
}

function configurarAcciones() {
    const thAcciones = document.getElementById("thAcciones");
    if (thAcciones) thAcciones.style.display = "";

    const btnToggle = document.getElementById("btnToggleFormulario");
    if (btnToggle) btnToggle.style.display = esAdministrador ? "" : "none";

    const seccionForm = document.getElementById("seccionFormularioActividad");

    if (!esAdministrador) {
        if (seccionForm) seccionForm.classList.add("d-none");
    }
}

function toggleFormulario() {
    if (!esAdministrador) return;
    const seccionForm = document.getElementById("seccionFormularioActividad");
    if (!seccionForm) return;

    seccionForm.classList.toggle("d-none");
    if (!seccionForm.classList.contains("d-none")) {
        seccionForm.scrollIntoView({ behavior: "smooth", block: "start" });
    }
}

function mostrarActividades() {
    if (!listaActividades) return;
    listaActividades.replaceChildren();

    if (actividades.length === 0) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 6;
        celda.className = "text-center py-4 text-muted";
        celda.textContent = "No hay actividades registradas.";
        fila.append(celda);
        listaActividades.append(fila);
        return;
    }

    actividades.forEach((actividad) => {
        const fila = document.createElement("tr");
        const recaudo = actividad.totalRecaudado !== undefined ? actividad.totalRecaudado : actividad.totalRecaudo;
        const totalInscritos = Number(actividad.totalInscritos || 0);
        const estaInscrito = Number(actividad.inscrito || 0) === 1;

        const celdaNombre = crearCelda(actividad.nombreActividad);
        celdaNombre.className = "fw-semibold text-primary";

        const celdaInscritos = document.createElement("td");
        if (esAdministrador) {
            const btnInscritos = document.createElement("button");
            btnInscritos.type = "button";
            btnInscritos.className = "btn btn-sm btn-outline-info";
            btnInscritos.innerHTML = `<i class="bi bi-people me-1"></i>${totalInscritos}`;
            btnInscritos.title = "Ver asociados inscritos";
            btnInscritos.addEventListener("click", () => verInscritos(actividad));
            celdaInscritos.append(btnInscritos);
        } else {
            const badgeCount = document.createElement("span");
            badgeCount.className = "badge bg-light text-dark border";
            badgeCount.textContent = `${totalInscritos} ${totalInscritos === 1 ? "inscrito" : "inscritos"}`;
            celdaInscritos.append(badgeCount);

            if (estaInscrito) {
                const badgeMiEstado = document.createElement("span");
                badgeMiEstado.className = "badge bg-success ms-1";
                badgeMiEstado.innerHTML = '<i class="bi bi-check-circle me-1"></i>Inscrito';
                celdaInscritos.append(badgeMiEstado);
            }
        }

        const acciones = document.createElement("td");
        acciones.className = "text-nowrap text-center";

        if (esAdministrador) {
            const botonEditar = document.createElement("button");
            botonEditar.type = "button";
            botonEditar.className = "btn btn-sm btn-outline-primary me-2";
            botonEditar.innerHTML = '<i class="bi bi-pencil-square"></i> Editar';
            botonEditar.addEventListener("click", () => abrirEdicion(actividad));

            const botonEliminar = document.createElement("button");
            botonEliminar.type = "button";
            botonEliminar.className = "btn btn-sm btn-outline-danger";
            botonEliminar.innerHTML = '<i class="bi bi-trash"></i> Eliminar';
            botonEliminar.addEventListener("click", () => eliminarActividad(actividad));

            acciones.append(botonEditar, botonEliminar);
        } else if (estaInscrito) {
            const botonCancelar = document.createElement("button");
            botonCancelar.type = "button";
            botonCancelar.className = "btn btn-sm btn-outline-danger";
            botonCancelar.innerHTML = '<i class="bi bi-x-circle me-1"></i>Cancelar inscripción';
            botonCancelar.addEventListener("click", () => cambiarInscripcion(actividad, false, botonCancelar));
            acciones.append(botonCancelar);
        } else {
            const botonInscribir = document.createElement("button");
            botonInscribir.type = "button";
            botonInscribir.className = "btn btn-sm btn-success";
            botonInscribir.innerHTML = '<i class="bi bi-check2-circle me-1"></i>Inscribirme';
            botonInscribir.addEventListener("click", () => cambiarInscripcion(actividad, true, botonInscribir));
            acciones.append(botonInscribir);
        }

        fila.append(
            celdaNombre,
            crearCelda(actividad.fechaEvento),
            crearCelda(actividad.municipio),
            crearCelda(formatearRecaudo(recaudo)),
            celdaInscritos,
            acciones
        );

        listaActividades.append(fila);
    });
}

async function cambiarInscripcion(actividad, inscribir, boton) {
    if (!inscribir && !confirm(`¿Deseas cancelar tu inscripción en "${actividad.nombreActividad}"?`)) {
        return;
    }

    if (boton) boton.disabled = true;
    try {
        const res = await solicitarApi("POST", {
            accion: inscribir ? "inscribir" : "cancelar_inscripcion",
            idActividad: actividad.idActividad
        });
        mostrarMensajeTabla("success", res.message || (inscribir ? "Inscripción realizada." : "Inscripción cancelada."));
        await cargarActividades();
    } catch (error) {
        mostrarMensajeTabla("danger", error.message || "No se pudo procesar la inscripción.");
    } finally {
        if (boton) boton.disabled = false;
    }
}

async function verInscritos(actividad) {
    if (!esAdministrador) return;

    const subtitulo = document.getElementById("subtituloInscritosActividad");
    const tbody = document.getElementById("listaInscritosActividad");
    if (subtitulo) {
        subtitulo.textContent = `Actividad: ${actividad.nombreActividad} (${actividad.fechaEvento || "-"})`;
    }
    if (tbody) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-3">Cargando inscritos...</td></tr>';
    }

    const modalEl = document.getElementById("modalInscritosActividad");
    if (!modalInscritosInstance && window.bootstrap && modalEl) {
        modalInscritosInstance = new bootstrap.Modal(modalEl);
    }
    if (modalInscritosInstance) {
        modalInscritosInstance.show();
    }

    try {
        const res = await solicitarApi("GET", null, `?inscritos=${encodeURIComponent(actividad.idActividad)}`);
        const inscritos = res.inscritos || [];
        if (!tbody) return;
        tbody.replaceChildren();

        if (inscritos.length === 0) {
            const fila = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = 4;
            td.className = "text-center text-muted py-3";
            td.textContent = "Aún no hay asociados inscritos en esta actividad.";
            fila.append(td);
            tbody.append(fila);
            return;
        }

        inscritos.forEach((persona) => {
            const fila = document.createElement("tr");
            fila.append(
                crearCelda(persona.documento),
                crearCelda(`${persona.nombres || ""} ${persona.apellidos || ""}`.trim()),
                crearCelda(persona.email),
                crearCelda(persona.telefono)
            );
            tbody.append(fila);
        });
    } catch (error) {
        if (tbody) {
            tbody.replaceChildren();
            const fila = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = 4;
            td.className = "text-center text-danger py-3";
            td.textContent = `Error al cargar inscritos: ${error.message}`;
            fila.append(td);
            tbody.append(fila);
        }
    }
}

async function cargarActividades() {
    try {
        const resultado = await solicitarApi("GET");
        const rolUsuario = (resultado.rol || localStorage.getItem("rol") || "asociado").toLowerCase().trim();
        esAdministrador = rolUsuario === "admin" || rolUsuario === "administrador";
        configurarAcciones();
        actividades = resultado.actividades || [];
        mostrarActividades();
    } catch (error) {
        console.error("Error al cargar actividades:", error);
        if (listaActividades) {
            listaActividades.replaceChildren();
            const fila = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = 6;
            td.className = "text-center text-danger py-4";
            td.textContent = `No se pudieron cargar las actividades: ${error.message}`;
            fila.append(td);
            listaActividades.append(fila);
        }
    }
}

function abrirEdicion(actividad) {
    if (!esAdministrador) return;

    document.getElementById("editIdActividad").value = actividad.idActividad;
    document.getElementById("editNombreActividad").value = actividad.nombreActividad || "";
    document.getElementById("editFechaActividad").value = actividad.fechaEvento || "";
    document.getElementById("editLugarActividad").value = actividad.municipio || "";

    const recaudo = actividad.totalRecaudado !== undefined ? actividad.totalRecaudado : actividad.totalRecaudo;
    document.getElementById("editCostoActividad").value = recaudo ?? 0;

    const modalEl = document.getElementById("modalEditarActividad");
    if (!modalEditarActividadInstance && window.bootstrap && modalEl) {
        modalEditarActividadInstance = new bootstrap.Modal(modalEl);
    }
    if (modalEditarActividadInstance) {
        modalEditarActividadInstance.show();
    }
}

async function guardarEdicionActividad(e) {
    e.preventDefault();

    const idActividad = document.getElementById("editIdActividad").value;
    const nombre = document.getElementById("editNombreActividad").value.trim();
    const fecha = document.getElementById("editFechaActividad").value;
    const lugar = document.getElementById("editLugarActividad").value.trim();
    const costo = parseFloat(document.getElementById("editCostoActividad").value) || 0;

    if (!idActividad || !nombre || !fecha || !lugar) {
        alert("Por favor complete todos los campos obligatorios.");
        return;
    }

    try {
        await solicitarApi("PUT", {
            idActividad: parseInt(idActividad, 10),
            nombreActividad: nombre,
            fechaEvento: fecha,
            municipio: lugar,
            totalRecaudado: costo
        });

        if (modalEditarActividadInstance) modalEditarActividadInstance.hide();
        alert("Actividad actualizada correctamente.");
        cargarActividades();
    } catch (error) {
        alert("Error al actualizar la actividad: " + error.message);
    }
}

async function eliminarActividad(actividad) {
    if (!esAdministrador) return;
    if (!confirm(`¿Está seguro de eliminar la actividad "${actividad.nombreActividad}"?`)) return;

    try {
        await solicitarApi("DELETE", { idActividad: actividad.idActividad });
        alert("Actividad eliminada correctamente.");
        cargarActividades();
    } catch (error) {
        alert("Error al eliminar la actividad: " + error.message);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const sesionActiva = localStorage.getItem("logueado") === "true" || localStorage.getItem("logeado") === "true";
    if (!sesionActiva) {
        window.location.href = "Login.html";
        return;
    }

    cargarActividades();

    const formulario = document.getElementById("formRegistroActividades");
    if (formulario) {
        formulario.addEventListener("submit", async function (e) {
            e.preventDefault();
            if (!this.checkValidity()) {
                e.stopPropagation();
                this.classList.add("was-validated");
                return;
            }

            const btnSubmit = this.querySelector('button[type="submit"]');
            if (btnSubmit) btnSubmit.disabled = true;

            const datos = {
                nombreActividad: document.getElementById("nombreActividad").value.trim(),
                fechaEvento: document.getElementById("fechaActividad").value,
                municipio: document.getElementById("lugarActividad").value,
                totalRecaudado: parseFloat(document.getElementById("costoInscripcion").value) || 0
            };

            try {
                await solicitarApi("POST", datos);
                const alerta = document.getElementById("alertaExito");
                if (alerta) {
                    alerta.classList.remove("d-none");
                    alerta.classList.add("show");
                    alerta.scrollIntoView({ behavior: "smooth", block: "center" });
                }
                this.reset();
                this.classList.remove("was-validated");
                cargarActividades();
            } catch (err) {
                alert("Error al registrar la actividad: " + err.message);
            } finally {
                if (btnSubmit) btnSubmit.disabled = false;
            }
        });
    }

    const formEdicion = document.getElementById("formEditarActividadModal");
    if (formEdicion) {
        formEdicion.addEventListener("submit", guardarEdicionActividad);
    }
});