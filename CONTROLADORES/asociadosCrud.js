let esAdministrador = false;
let asociados = [];
let modalEditarAsociadoInstance = null;

async function solicitarApiAsociados(metodo, datos) {
    const opciones = {
        method: metodo,
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-User-Role': localStorage.getItem('rol') || 'asociado',
            'X-User-Document': localStorage.getItem('documento') || ''
        }
    };

    if (datos && (metodo === 'POST' || metodo === 'PUT' || metodo === 'DELETE')) {
        opciones.body = JSON.stringify(datos);
    }

    const respuesta = await fetch("../modelo/gestionarAsociados.php", opciones);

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
        throw new Error(resultado.message || "Error en la operación.");
    }

    return resultado;
}

async function cargarAsociados() {
    const lista = document.getElementById("listaAsociados");
    try {
        const resultado = await solicitarApiAsociados("GET");
        const rolUsuario = (resultado.rol || localStorage.getItem('rol') || 'asociado').toLowerCase().trim();
        esAdministrador = (rolUsuario === 'admin' || rolUsuario === 'administrador');

        configurarVistaAsociados();
        asociados = resultado.asociados || [];
        mostrarAsociados();
    } catch (error) {
        console.error("Error al cargar asociados:", error);
        if (lista) {
            lista.innerHTML = `<tr><td colspan="${esAdministrador ? 7 : 6}" class="text-center text-danger py-4">
                <i class="bi bi-exclamation-circle me-2"></i>No se pudieron cargar los asociados: ${error.message}
            </td></tr>`;
        }
    }
}

function configurarVistaAsociados() {
    const thAcciones = document.getElementById("thAccionesAsociados");
    if (thAcciones) thAcciones.style.display = "";

    const btnToggle = document.getElementById("btnToggleFormulario");
    if (btnToggle) btnToggle.style.display = esAdministrador ? "" : "none";

    const seccionForm = document.getElementById("seccionFormularioAsociado");

    if (!esAdministrador) {
        if (seccionForm) seccionForm.classList.add("d-none");
    }
}

function toggleFormulario() {
    if (!esAdministrador) return;
    const seccionForm = document.getElementById("seccionFormularioAsociado");
    if (!seccionForm) return;

    seccionForm.classList.toggle("d-none");
    if (!seccionForm.classList.contains("d-none")) {
        seccionForm.scrollIntoView({ behavior: "smooth", block: "start" });
    }
}

function mostrarAsociados() {
    const lista = document.getElementById("listaAsociados");
    if (!lista) return;
    lista.replaceChildren();

    const visibles = asociados.filter((socio) => !(socio.rol && socio.rol.toLowerCase() === 'admin'));

    if (visibles.length === 0) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = esAdministrador ? 7 : 6;
        celda.className = "text-center py-4 text-muted";
        celda.innerHTML = '<i class="bi bi-people fs-4 d-block mb-1"></i>No hay asociados registrados.';
        fila.append(celda);
        lista.append(fila);
        return;
    }

    visibles.forEach((socio) => {
        const fila = document.createElement("tr");

        const celdaDoc = document.createElement("td");
        celdaDoc.className = "fw-semibold text-primary";
        celdaDoc.textContent = socio.documento || '-';

        const celdaNombre = document.createElement("td");
        celdaNombre.textContent = `${socio.nombres || ''} ${socio.apellidos || ''}`.trim() || 'Sin Nombre';

        const celdaCiudad = document.createElement("td");
        celdaCiudad.textContent = socio.ciudad || '-';

        const celdaTel = document.createElement("td");
        celdaTel.textContent = socio.telefono || '-';

        const celdaEmail = document.createElement("td");
        celdaEmail.textContent = socio.email || '-';

        const celdaRol = document.createElement("td");
        celdaRol.innerHTML = '<span class="badge bg-info text-dark"><i class="bi bi-person me-1"></i>Asociado</span>';

        fila.append(celdaDoc, celdaNombre, celdaCiudad, celdaTel, celdaEmail, celdaRol);

        const acciones = document.createElement("td");
        acciones.className = "text-nowrap text-center";

        if (esAdministrador) {
            const btnEditar = document.createElement("button");
            btnEditar.type = "button";
            btnEditar.className = "btn btn-sm btn-outline-primary me-2";
            btnEditar.innerHTML = '<i class="bi bi-pencil-square"></i> Editar';
            btnEditar.addEventListener("click", () => abrirEdicionAsociado(socio));

            const btnEliminar = document.createElement("button");
            btnEliminar.type = "button";
            btnEliminar.className = "btn btn-sm btn-outline-danger";
            btnEliminar.innerHTML = '<i class="bi bi-trash"></i> Eliminar';
            btnEliminar.addEventListener("click", () => eliminarAsociado(socio));

            acciones.append(btnEditar, btnEliminar);
        } else {
            const btnEditarPerfil = document.createElement("button");
            btnEditarPerfil.type = "button";
            btnEditarPerfil.className = "btn btn-sm btn-outline-success";
            btnEditarPerfil.innerHTML = '<i class="bi bi-person-gear me-1"></i>Editar Perfil';
            btnEditarPerfil.addEventListener("click", () => abrirEdicionAsociado(socio));
            acciones.append(btnEditarPerfil);
        }

        fila.append(acciones);
        lista.append(fila);
    });
}

function abrirEdicionAsociado(socio) {
    const docInput = document.getElementById("editDocAsociado");
    if (docInput) {
        docInput.value = socio.documento || '';
        docInput.readOnly = !esAdministrador;
        docInput.disabled = !esAdministrador;
    }

    document.getElementById("editIdAsociado").value = socio.idAsociado;
    document.getElementById("editNombres").value = socio.nombres || '';
    document.getElementById("editApellidos").value = socio.apellidos || '';
    document.getElementById("editFechaNacimiento").value = socio.fechaNacimiento || '';
    document.getElementById("editGenero").value = socio.genero || 'Otro';
    document.getElementById("editCiudad").value = socio.ciudad || '';
    document.getElementById("editDireccion").value = socio.direccionResidencia || '';
    document.getElementById("editTelefono").value = socio.telefono || '';
    document.getElementById("editEmail").value = socio.email || '';

    const grupoRol = document.getElementById("grupoEditRol");
    const rolSelect = document.getElementById("editRol");
    if (rolSelect) {
        rolSelect.value = (socio.rol && socio.rol.toLowerCase() === 'admin') ? 'admin' : 'asociado';
        rolSelect.disabled = !esAdministrador;
    }
    if (grupoRol) {
        grupoRol.classList.toggle("d-none", !esAdministrador);
    }

    const grupoPwdActual = document.getElementById("grupoEditPasswordActual");
    if (grupoPwdActual) {
        grupoPwdActual.classList.toggle("d-none", esAdministrador);
    }
    const pwdActualInput = document.getElementById("editPasswordActual");
    const nuevaPwdInput = document.getElementById("editNuevaPassword");
    const confPwdInput = document.getElementById("editConfirmarPassword");
    if (pwdActualInput) pwdActualInput.value = '';
    if (nuevaPwdInput) nuevaPwdInput.value = '';
    if (confPwdInput) confPwdInput.value = '';

    const tituloModal = document.getElementById("modalEditarAsociadoLabel");
    if (tituloModal) {
        tituloModal.innerHTML = esAdministrador
            ? '<i class="bi bi-pencil-square me-2"></i>Editar Asociado'
            : '<i class="bi bi-person-gear me-2"></i>Editar Mi Perfil';
    }

    const modalEl = document.getElementById("modalEditarAsociado");
    if (!modalEditarAsociadoInstance && window.bootstrap && modalEl) {
        modalEditarAsociadoInstance = new bootstrap.Modal(modalEl);
    }
    if (modalEditarAsociadoInstance) modalEditarAsociadoInstance.show();
}

async function guardarEdicionAsociado(e) {
    e.preventDefault();

    const idAsociado = document.getElementById("editIdAsociado").value;
    const documento = document.getElementById("editDocAsociado").value.trim();
    const nombres = document.getElementById("editNombres").value.trim();
    const apellidos = document.getElementById("editApellidos").value.trim();
    const fechaNacimiento = document.getElementById("editFechaNacimiento").value;
    const genero = document.getElementById("editGenero").value;
    const ciudad = document.getElementById("editCiudad").value.trim();
    const direccion = document.getElementById("editDireccion").value.trim();
    const telefono = document.getElementById("editTelefono").value.trim();
    const email = document.getElementById("editEmail").value.trim();
    const rol = document.getElementById("editRol").value;
    const passwordActual = document.getElementById("editPasswordActual")?.value || '';
    const nuevaPassword = document.getElementById("editNuevaPassword")?.value || '';
    const confirmarPassword = document.getElementById("editConfirmarPassword")?.value || '';

    if (!idAsociado || !nombres || !apellidos || !email || !fechaNacimiento) {
        alert("Nombres, apellidos, fecha de nacimiento y correo electrónico son obligatorios.");
        return;
    }

    if (!esAdministrador && (!ciudad || !direccion || !telefono)) {
        alert("Completa ciudad, dirección y teléfono para guardar tu perfil.");
        return;
    }

    if (nuevaPassword !== '') {
        if (nuevaPassword.length < 8) {
            alert("La nueva contraseña debe tener al menos 8 caracteres.");
            return;
        }
        if (nuevaPassword !== confirmarPassword) {
            alert("Las contraseñas nuevas no coinciden.");
            return;
        }
        if (!esAdministrador && !passwordActual) {
            alert("Ingresa tu contraseña actual para confirmar el cambio.");
            return;
        }
    }

    const payload = {
        idAsociado: parseInt(idAsociado, 10),
        nombres,
        apellidos,
        fechaNacimiento,
        genero,
        ciudad,
        direccionResidencia: direccion,
        telefono,
        email
    };

    if (esAdministrador) {
        payload.documento = documento;
        payload.rol = rol;
    }

    if (nuevaPassword !== '') {
        payload.nuevaPassword = nuevaPassword;
        payload.confirmarPassword = confirmarPassword;
        if (!esAdministrador) {
            payload.passwordActual = passwordActual;
        }
    }

    try {
        const res = await solicitarApiAsociados("PUT", payload);

        if (res.perfil && (!esAdministrador || String(res.perfil.documento) === localStorage.getItem("documento"))) {
            const nombreCompleto = `${res.perfil.nombres || ''} ${res.perfil.apellidos || ''}`.trim();
            if (nombreCompleto) localStorage.setItem("nombre", nombreCompleto);
            if (res.perfil.email) localStorage.setItem("email", res.perfil.email);
            if (res.perfil.documento) localStorage.setItem("documento", String(res.perfil.documento));
        }

        if (modalEditarAsociadoInstance) modalEditarAsociadoInstance.hide();
        alert(res.message || "Asociado actualizado exitosamente.");
        cargarAsociados();
    } catch (error) {
        alert("Error al actualizar el asociado: " + error.message);
    }
}

async function eliminarAsociado(socio) {
    if (!esAdministrador) return;

    const nombre = `${socio.nombres || ''} ${socio.apellidos || ''}`.trim() || socio.documento;
    if (!confirm(`¿Está seguro de eliminar al asociado "${nombre}" (Doc: ${socio.documento})?`)) return;

    try {
        await solicitarApiAsociados("DELETE", { idAsociado: socio.idAsociado });
        alert("Asociado eliminado correctamente.");
        cargarAsociados();
    } catch (error) {
        alert("Error al eliminar el asociado: " + error.message);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const sesionActiva = localStorage.getItem("logueado") === "true" || localStorage.getItem("logeado") === "true";
    if (!sesionActiva) {
        window.location.href = "Login.html";
        return;
    }

    const rol = (localStorage.getItem('rol') || 'asociado').toLowerCase().trim();
    esAdministrador = (rol === 'admin' || rol === 'administrador');
    configurarVistaAsociados();
    cargarAsociados();

    const hoy = new Date().toISOString().split('T')[0];
    const fechaAfil = document.getElementById('fechaAfiliacion');
    if (fechaAfil) fechaAfil.value = hoy;

    const formEditar = document.getElementById("formEditarAsociadoModal");
    if (formEditar) {
        formEditar.addEventListener("submit", guardarEdicionAsociado);
    }

    const formulario = document.getElementById("formRegistroAsociados");
    if (formulario) {
        formulario.addEventListener("submit", async function (e) {
            e.preventDefault();

            const pwd = document.getElementById('password')?.value;
            const confirmPwd = document.getElementById('confirmarPassword')?.value;
            if (pwd && confirmPwd && pwd !== confirmPwd) {
                alert('Las contraseñas no coinciden.');
                return;
            }

            if (!this.checkValidity()) {
                e.stopPropagation();
                this.classList.add("was-validated");
                return;
            }

            const btnSubmit = this.querySelector('button[type="submit"]');
            if (btnSubmit) btnSubmit.disabled = true;

            const datos = Object.fromEntries(new FormData(this).entries());

            try {
                await solicitarApiAsociados("POST", datos);
                const alerta = document.getElementById("alertaExito");
                if (alerta) {
                    alerta.classList.remove("d-none");
                    alerta.classList.add("show");
                }
                formulario.reset();
                formulario.classList.remove("was-validated");
                if (fechaAfil) fechaAfil.value = hoy;
                cargarAsociados();
            } catch (error) {
                alert("Error al registrar el asociado: " + error.message);
            } finally {
                if (btnSubmit) btnSubmit.disabled = false;
            }
        });
    }
});