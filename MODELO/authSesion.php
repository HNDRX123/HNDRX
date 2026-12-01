<?php

function requerirSesionAutenticada(string $mensajeNoAutenticado = "Inicia sesión para continuar."): array {
    if (session_status() === PHP_SESSION_NONE) {
        session_start();
    }

    $rolActual = strtolower(trim((string)($_SESSION["rol"] ?? '')));
    if ($rolActual === 'administrador') {
        $rolActual = 'admin';
    } elseif ($rolActual !== '' && $rolActual !== 'admin') {
        $rolActual = 'asociado';
    }

    $docSesion = trim((string)($_SESSION["documento"] ?? $_SESSION["document"] ?? ''));
    $idAsociado = filter_var($_SESSION["idAsociado"] ?? null, FILTER_VALIDATE_INT) ?: null;

    if ($rolActual === '' || ($docSesion === '' && !$idAsociado)) {
        throw new Exception($mensajeNoAutenticado, 401);
    }

    return [
        'rol'        => $rolActual,
        'documento'  => $docSesion,
        'idAsociado' => $idAsociado,
    ];
}
