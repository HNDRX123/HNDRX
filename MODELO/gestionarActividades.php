<?php

session_start();
header("Content-Type: application/json; charset=utf-8");
require_once __DIR__ . "/authSesion.php";

function responderJson(int $status, array $payload): never {
    http_response_code($status);
    echo json_encode($payload);
    exit;
}

function leerDatos(): array {
    $raw = file_get_contents("php://input");
    $datos = json_decode($raw, true);

    if (json_last_error() !== JSON_ERROR_NONE || !is_array($datos)) {
        if (!empty($_POST)) {
            return $_POST;
        }
        if (empty($raw)) {
            return [];
        }
        throw new Exception("Error al decodificar JSON: " . json_last_error_msg(), 400);
    }

    return $datos;
}

function validarActividad(array $datos): array {
    $nombre = $datos['nombreActividad'] ?? null;
    $fecha = $datos['fechaEvento'] ?? null;
    $municipio = $datos['municipio'] ?? null;
    $recaudo = $datos['totalRecaudado'] ?? $datos['totalRecaudo'] ?? 0;

    if (!is_string($nombre) || trim($nombre) === "" || strlen($nombre) > 100 ||
        !is_string($municipio) || trim($municipio) === "" || strlen($municipio) > 50) {
        throw new Exception("Ingresa un nombre y municipio válidos.", 400);
    }

    if (empty($fecha)) {
        throw new Exception("La fecha del evento es requerida.", 400);
    }

    return [
        "nombreActividad" => trim($nombre),
        "fechaEvento"     => $fecha,
        "municipio"       => trim($municipio),
        "totalRecaudado"  => is_numeric($recaudo) ? (float)$recaudo : 0.0
    ];
}

function validarId(mixed $id): int {
    $idActividad = filter_var($id, FILTER_VALIDATE_INT, ["options" => ["min_range" => 1]]);
    if ($idActividad === false) {
        throw new Exception("El identificador de la actividad no es válido.", 400);
    }
    return $idActividad;
}

try {
    $sesion = requerirSesionAutenticada("Inicia sesión para consultar o gestionar las actividades.");
    $rolActual = $sesion['rol'];
    $docSesion = $sesion['documento'];

    $metodo = strtoupper($_SERVER["REQUEST_METHOD"] ?? 'GET');
    if (!in_array($metodo, ["GET", "POST", "PUT", "DELETE"], true)) {
        throw new Exception("Método HTTP no permitido.", 405);
    }

    require_once __DIR__ . "/registroActividad.php";
    $actividad = new RegistroActividad();

    $idAsociadoSesion = $sesion['idAsociado'];
    if (!$idAsociadoSesion && $docSesion !== '') {
        $idAsociadoSesion = $actividad->obtenerIdAsociadoPorDocumento($docSesion);
    }

    $datos = ($metodo === "GET") ? [] : leerDatos();
    $accion = trim((string)($datos["accion"] ?? ''));
    $esAccionInscripcion = ($metodo === "POST" && in_array($accion, ["inscribir", "cancelar_inscripcion"], true));

    if ($metodo !== "GET" && !$esAccionInscripcion && $rolActual !== "admin") {
        throw new Exception("No tienes permisos para realizar esta acción.", 403);
    }

    switch ($metodo) {
        case "GET":
            if (isset($_GET["inscritos"])) {
                if ($rolActual !== "admin") {
                    throw new Exception("No tienes permisos para consultar la lista de inscritos.", 403);
                }
                $idActividad = validarId($_GET["inscritos"]);
                responderJson(200, [
                    "success"   => true,
                    "inscritos" => $actividad->obtenerInscritos($idActividad)
                ]);
            }

            responderJson(200, [
                "success"     => true,
                "rol"         => $rolActual,
                "actividades" => $actividad->obtenerActividades($idAsociadoSesion)
            ]);

        case "POST":
            if ($accion === "inscribir") {
                if (!$idAsociadoSesion) {
                    throw new Exception("No se pudo identificar tu cuenta de asociado. Vuelve a iniciar sesión.", 401);
                }
                $idActividad = validarId($datos["idActividad"] ?? null);
                $actividad->inscribirAsociado($idActividad, $idAsociadoSesion);
                responderJson(201, ["success" => true, "message" => "Te has inscrito exitosamente en la actividad."]);
            }

            if ($accion === "cancelar_inscripcion") {
                if (!$idAsociadoSesion) {
                    throw new Exception("No se pudo identificar tu cuenta de asociado. Vuelve a iniciar sesión.", 401);
                }
                $idActividad = validarId($datos["idActividad"] ?? null);
                if (!$actividad->cancelarInscripcion($idActividad, $idAsociadoSesion)) {
                    throw new Exception("No tenías una inscripción activa en esta actividad.", 404);
                }
                responderJson(200, ["success" => true, "message" => "Tu inscripción en la actividad ha sido cancelada."]);
            }

            $datosValidados = validarActividad($datos);
            $actividad->guardar($datosValidados);
            responderJson(201, ["success" => true, "message" => "Actividad creada exitosamente."]);

        case "PUT":
            $datos["idActividad"] = validarId($datos["idActividad"] ?? null);
            $datosFinal = array_merge($datos, validarActividad($datos));

            if (!$actividad->editar($datosFinal)) {
                throw new Exception("No se encontró la actividad para actualizar.", 404);
            }
            responderJson(200, ["success" => true, "message" => "Actividad actualizada correctamente."]);

        case "DELETE":
            $id = $datos["idActividad"] ?? ($_GET["idActividad"] ?? null);
            $idActividad = validarId($id);

            if (!$actividad->eliminar($idActividad)) {
                throw new Exception("No se encontró la actividad para eliminar.", 404);
            }
            responderJson(200, ["success" => true, "message" => "Actividad eliminada correctamente."]);
    }
} catch (Exception $e) {
    $codigo = ($e->getCode() >= 400 && $e->getCode() < 600) ? (int)$e->getCode() : 400;
    responderJson($codigo, ["success" => false, "message" => $e->getMessage()]);
}