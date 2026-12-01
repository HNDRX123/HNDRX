<?php

session_start();
header("Content-Type: application/json; charset=utf-8");
require_once __DIR__ . '/../config/conexion.php';
require_once __DIR__ . '/authSesion.php';

function responderJson(int $status, array $payload): never {
    http_response_code($status);
    echo json_encode($payload);
    exit;
}

function clavePorDefecto(string $documento): string {
    $doc = trim($documento);
    return strlen($doc) >= 8 ? $doc : str_pad($doc, 8, '0', STR_PAD_RIGHT);
}

function detectarColumnaClave(PDO $db): string {
    $columnas = $db->query("DESCRIBE asociados")->fetchAll(PDO::FETCH_COLUMN);
    return in_array('clave', $columnas, true) ? 'clave' : 'password';
}

function obtenerIdAsociadoSesion(PDO $db, ?string $docSesion): ?int {
    $idSesion = filter_var($_SESSION["idAsociado"] ?? null, FILTER_VALIDATE_INT) ?: null;
    if ($idSesion) {
        return $idSesion;
    }
    $doc = trim((string)$docSesion);
    if ($doc === '') {
        return null;
    }
    $stmt = $db->prepare("SELECT idAsociado FROM asociados WHERE documento = :doc LIMIT 1");
    $stmt->execute([':doc' => $doc]);
    $id = $stmt->fetchColumn();
    return $id ? (int)$id : null;
}

function normalizarGenero(?string $raw, string $fallback = 'Otro'): string {
    $gen = ucfirst(strtolower(trim((string)$raw)));
    if ($gen === 'Otros') {
        $gen = 'Otro';
    }
    return in_array($gen, ['Masculino', 'Femenino', 'Otro'], true) ? $gen : $fallback;
}

function obtenerPerfilPorId(PDO $db, int $idAsociado): ?array {
    $stmt = $db->prepare("
        SELECT idAsociado, documento, nombres, apellidos, fechaNacimiento,
               genero, direccionResidencia, ciudad, telefono, email, rol
        FROM asociados
        WHERE idAsociado = :id
        LIMIT 1
    ");
    $stmt->execute([':id' => $idAsociado]);
    $fila = $stmt->fetch();
    return $fila ?: null;
}

try {
    $sesion = requerirSesionAutenticada("Inicia sesión para consultar o gestionar los asociados.");
    $rolActual = $sesion['rol'];
    $docSesion = $sesion['documento'];

    $conexion = (new conexion())->conectar();

    $metodo = strtoupper($_SERVER["REQUEST_METHOD"] ?? 'GET');
    $raw = file_get_contents("php://input");
    $datos = json_decode($raw, true);
    if (!is_array($datos) || empty($datos)) {
        $datos = $_POST;
    }

    $esAdmin = ($rolActual === 'admin');
    $idAsociadoSesion = $sesion['idAsociado'] ?: obtenerIdAsociadoSesion($conexion, $docSesion);

    if (!in_array($metodo, ["GET", "PUT"], true) && !$esAdmin) {
        throw new Exception("No tienes permisos de administrador para realizar esta acción.", 403);
    }

    switch ($metodo) {
        case "GET":
            if (isset($_GET['perfil'])) {
                if (!$idAsociadoSesion) {
                    throw new Exception("No se pudo identificar tu perfil. Vuelve a iniciar sesión.", 401);
                }
                $perfil = obtenerPerfilPorId($conexion, $idAsociadoSesion);
                if (!$perfil) {
                    throw new Exception("No se encontró el perfil del asociado.", 404);
                }
                responderJson(200, [
                    "success" => true,
                    "rol"     => $rolActual ?: strtolower((string)$perfil['rol']),
                    "perfil"  => $perfil
                ]);
            }

            if ($esAdmin) {
                $sql = "SELECT idAsociado, documento, nombres, apellidos, fechaNacimiento,
                               genero, direccionResidencia, ciudad, telefono, email, rol
                        FROM asociados ORDER BY idAsociado DESC";
                $asociados = $conexion->query($sql)->fetchAll();
            } else {
                $asociados = $idAsociadoSesion ? array_filter([obtenerPerfilPorId($conexion, $idAsociadoSesion)]) : [];
            }

            responderJson(200, [
                "success"   => true,
                "rol"       => $rolActual,
                "asociados" => array_values($asociados)
            ]);

        case "POST":
            require_once __DIR__ . '/asociado.php';
            if ((!isset($datos['password']) || trim((string)$datos['password']) === '') && !empty($datos['documento'])) {
                $datos['password'] = clavePorDefecto((string)$datos['documento']);
            }

            $asoc = new asociado($datos);
            if (!$asoc->guardar()) {
                throw new Exception("Error al guardar el asociado.", 500);
            }
            responderJson(201, ["success" => true, "message" => "Asociado registrado correctamente."]);

        case "PUT":
            if ($esAdmin) {
                $id = filter_var($datos['idAsociado'] ?? null, FILTER_VALIDATE_INT);
                if (!$id) {
                    throw new Exception("Identificador de asociado no válido.", 400);
                }
            } else {
                if (!$idAsociadoSesion) {
                    throw new Exception("No se pudo identificar tu cuenta. Vuelve a iniciar sesión.", 401);
                }
                $id = $idAsociadoSesion;
            }

            $existente = obtenerPerfilPorId($conexion, $id);
            if (!$existente) {
                throw new Exception("No se encontró el asociado para actualizar.", 404);
            }

            $nombres = trim((string)($datos['nombres'] ?? $datos['nombre'] ?? ''));
            $apellidos = trim((string)($datos['apellidos'] ?? $datos['apellido'] ?? ''));
            $telefono = trim((string)($datos['telefono'] ?? ''));
            $email = trim((string)($datos['email'] ?? ''));
            $ciudad = trim((string)($datos['ciudad'] ?? ''));
            $direccion = trim((string)($datos['direccionResidencia'] ?? $datos['direccion'] ?? ''));
            $fechaNacimiento = trim((string)($datos['fechaNacimiento'] ?? $existente['fechaNacimiento'] ?? ''));
            $genero = normalizarGenero($datos['genero'] ?? null, (string)($existente['genero'] ?? 'Otro'));

            if ($nombres === '' || $apellidos === '' || $email === '') {
                throw new Exception("Nombres, apellidos y correo electrónico son obligatorios.", 400);
            }
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                throw new Exception("El correo electrónico no tiene un formato válido.", 400);
            }

            if ($fechaNacimiento !== '') {
                $dt = DateTime::createFromFormat('Y-m-d', $fechaNacimiento);
                if (!$dt || $dt->format('Y-m-d') !== $fechaNacimiento) {
                    throw new Exception("La fecha de nacimiento no tiene un formato válido.", 400);
                }
            }

            if (!$esAdmin && ($fechaNacimiento === '' || $direccion === '' || $ciudad === '' || $telefono === '')) {
                throw new Exception("Completa todos los campos obligatorios de tu perfil.", 400);
            }

            $dupEmail = $conexion->prepare("SELECT idAsociado FROM asociados WHERE email = :email AND idAsociado <> :id LIMIT 1");
            $dupEmail->execute([':email' => $email, ':id' => $id]);
            if ($dupEmail->fetchColumn()) {
                throw new Exception("El correo electrónico ya se encuentra registrado por otro asociado.", 409);
            }

            $documentoFinal = (string)$existente['documento'];
            if ($esAdmin && isset($datos['documento']) && trim((string)$datos['documento']) !== '') {
                $docInput = trim((string)$datos['documento']);
                if (!preg_match('/^\d{4,15}$/', $docInput)) {
                    throw new Exception("El documento debe contener solo números (entre 4 y 15 dígitos).", 400);
                }
                $documentoFinal = $docInput;
            }

            $rolFinal = (string)$existente['rol'];
            if ($esAdmin && isset($datos['rol']) && trim((string)$datos['rol']) !== '') {
                $rolFinal = (strtolower(trim((string)$datos['rol'])) === 'admin') ? 'Admin' : 'Asociado';
            }

            $colClave = detectarColumnaClave($conexion);
            $nuevaPassword = (string)($datos['nuevaPassword'] ?? $datos['password'] ?? '');
            $confirmarPassword = (string)($datos['confirmarPassword'] ?? '');
            $passwordActual = (string)($datos['passwordActual'] ?? '');
            $hashNuevaClave = null;

            if ($nuevaPassword !== '') {
                if (strlen($nuevaPassword) < 8) {
                    throw new Exception("La nueva contraseña debe tener al menos 8 caracteres.", 400);
                }
                if ($confirmarPassword !== '' && $nuevaPassword !== $confirmarPassword) {
                    throw new Exception("Las contraseñas nuevas no coinciden.", 400);
                }
                if (!$esAdmin) {
                    if ($passwordActual === '') {
                        throw new Exception("Ingresa tu contraseña actual para confirmar el cambio.", 400);
                    }
                    $stmtPwd = $conexion->prepare("SELECT {$colClave} FROM asociados WHERE idAsociado = :id LIMIT 1");
                    $stmtPwd->execute([':id' => $id]);
                    $dbPwd = (string)$stmtPwd->fetchColumn();
                    $coincide = ($dbPwd !== '') && (password_verify($passwordActual, $dbPwd) || hash_equals($dbPwd, $passwordActual));
                    if (!$coincide) {
                        throw new Exception("La contraseña actual ingresada es incorrecta.", 400);
                    }
                }
                $hashNuevaClave = password_hash($nuevaPassword, PASSWORD_DEFAULT);
            }

            $setCampos = "
                documento = :documento,
                nombres = :nombres,
                apellidos = :apellidos,
                fechaNacimiento = :fechaNacimiento,
                genero = :genero,
                direccionResidencia = :direccion,
                ciudad = :ciudad,
                telefono = :telefono,
                email = :email,
                rol = :rol
            ";
            $params = [
                ':documento'       => $documentoFinal,
                ':nombres'         => $nombres,
                ':apellidos'       => $apellidos,
                ':fechaNacimiento' => $fechaNacimiento,
                ':genero'          => $genero,
                ':direccion'       => $direccion,
                ':ciudad'          => $ciudad,
                ':telefono'        => $telefono,
                ':email'           => $email,
                ':rol'             => $rolFinal,
                ':id'              => $id
            ];

            if ($hashNuevaClave !== null) {
                $setCampos .= ", {$colClave} = :clave";
                $params[':clave'] = $hashNuevaClave;
            }

            $sql = "UPDATE asociados SET {$setCampos} WHERE idAsociado = :id";
            $conexion->prepare($sql)->execute($params);

            $perfilActualizado = obtenerPerfilPorId($conexion, $id);
            if ($idAsociadoSesion && $id === $idAsociadoSesion && $perfilActualizado) {
                $_SESSION["nombre"] = trim(($perfilActualizado['nombres'] ?? '') . ' ' . ($perfilActualizado['apellidos'] ?? ''));
                $_SESSION["email"] = (string)($perfilActualizado['email'] ?? $email);
                $_SESSION["documento"] = (string)($perfilActualizado['documento'] ?? $documentoFinal);
                $_SESSION["document"] = $_SESSION["documento"];
            }

            responderJson(200, [
                "success" => true,
                "message" => $hashNuevaClave !== null
                    ? "Perfil y contraseña actualizados correctamente."
                    : ($esAdmin ? "Asociado actualizado correctamente." : "Tu perfil ha sido actualizado correctamente."),
                "perfil"  => $perfilActualizado
            ]);

        case "DELETE":
            $id = filter_var($datos['idAsociado'] ?? ($_GET['idAsociado'] ?? null), FILTER_VALIDATE_INT);
            if (!$id) {
                throw new Exception("Identificador de asociado no válido.", 400);
            }

            $stmt = $conexion->prepare("DELETE FROM asociados WHERE idAsociado = :id");
            $stmt->execute([':id' => $id]);

            if ($stmt->rowCount() <= 0) {
                throw new Exception("No se encontró el asociado o ya fue eliminado.", 404);
            }

            responderJson(200, ["success" => true, "message" => "Asociado eliminado correctamente."]);

        default:
            throw new Exception("Método HTTP no permitido.", 405);
    }
} catch (PDOException $e) {
    if ($e->getCode() === '23000' || (isset($e->errorInfo[1]) && $e->errorInfo[1] == 1062)) {
        responderJson(409, ["success" => false, "message" => "El documento o correo electrónico ya se encuentra registrado."]);
    }
    responderJson(500, ["success" => false, "message" => "Error de base de datos: " . $e->getMessage()]);
} catch (Exception $e) {
    $codigo = ($e->getCode() >= 400 && $e->getCode() < 600) ? (int)$e->getCode() : 400;
    responderJson($codigo, ["success" => false, "message" => $e->getMessage()]);
}