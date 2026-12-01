<?php

require_once __DIR__ . '/../config/conexion.php';

class RegistroActividad {
    private ?PDO $conexion = null;

    public function __construct() {}

    private function obtenerConexion(): PDO {
        if ($this->conexion === null) {
            $this->conexion = (new conexion())->conectar();
        }
        return $this->conexion;
    }

    private function detectarColumnaRecaudo(PDO $db): string {
        $columnas = $db->query("DESCRIBE actividades")->fetchAll(PDO::FETCH_COLUMN);
        return in_array('totalRecaudado', $columnas, true) ? 'totalRecaudado' : 'totalRecaudo';
    }

    private function asegurarTablaInscripciones(PDO $db): void {
        $existe = $db->query("SHOW TABLES LIKE 'actividades_asociado'")->fetchColumn();
        if (!$existe) {
            $db->exec("
                CREATE TABLE IF NOT EXISTS actividades_asociado (
                    idParticipacion INT NOT NULL AUTO_INCREMENT,
                    idAsociado INT NOT NULL,
                    idActividad INT NOT NULL,
                    PRIMARY KEY (idParticipacion),
                    KEY idAsociado (idAsociado),
                    KEY idActividad (idActividad),
                    CONSTRAINT actividades_asociado_ibfk_1 FOREIGN KEY (idAsociado) REFERENCES asociados (idAsociado) ON DELETE CASCADE ON UPDATE CASCADE,
                    CONSTRAINT actividades_asociado_ibfk_2 FOREIGN KEY (idActividad) REFERENCES actividades (idActividad) ON DELETE CASCADE ON UPDATE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
            ");
        }
    }

    public function obtenerIdAsociadoPorDocumento(string $documento): ?int {
        $doc = trim($documento);
        if ($doc === '') {
            return null;
        }
        $db = $this->obtenerConexion();
        $stmt = $db->prepare("SELECT idAsociado FROM asociados WHERE documento = :doc LIMIT 1");
        $stmt->execute([':doc' => $doc]);
        $id = $stmt->fetchColumn();
        return $id ? (int)$id : null;
    }

    public function obtenerActividades(?int $idAsociado = null): array {
        $db = $this->obtenerConexion();
        $this->asegurarTablaInscripciones($db);
        $colRecaudo = $this->detectarColumnaRecaudo($db);

        if ($idAsociado !== null && $idAsociado > 0) {
            $sql = "SELECT a.idActividad, a.nombreActividad, a.fechaEvento, a.municipio, a.{$colRecaudo},
                           COALESCE(cnt.totalInscritos, 0) AS totalInscritos,
                           CASE WHEN mi.idParticipacion IS NOT NULL THEN 1 ELSE 0 END AS inscrito
                    FROM actividades a
                    LEFT JOIN (
                        SELECT idActividad, COUNT(*) AS totalInscritos
                        FROM actividades_asociado
                        GROUP BY idActividad
                    ) cnt ON cnt.idActividad = a.idActividad
                    LEFT JOIN actividades_asociado mi
                        ON mi.idActividad = a.idActividad AND mi.idAsociado = :idAsociado
                    ORDER BY a.fechaEvento ASC";
            $consulta = $db->prepare($sql);
            $consulta->execute([':idAsociado' => $idAsociado]);
            return $consulta->fetchAll();
        }

        $sql = "SELECT a.idActividad, a.nombreActividad, a.fechaEvento, a.municipio, a.{$colRecaudo},
                       COALESCE(cnt.totalInscritos, 0) AS totalInscritos,
                       0 AS inscrito
                FROM actividades a
                LEFT JOIN (
                    SELECT idActividad, COUNT(*) AS totalInscritos
                    FROM actividades_asociado
                    GROUP BY idActividad
                ) cnt ON cnt.idActividad = a.idActividad
                ORDER BY a.fechaEvento ASC";
        $consulta = $db->prepare($sql);
        $consulta->execute();
        return $consulta->fetchAll();
    }

    public function inscribirAsociado(int $idActividad, int $idAsociado): bool {
        $db = $this->obtenerConexion();
        $this->asegurarTablaInscripciones($db);

        $existeAct = $db->prepare("SELECT 1 FROM actividades WHERE idActividad = :id");
        $existeAct->execute([':id' => $idActividad]);
        if (!$existeAct->fetchColumn()) {
            throw new Exception("La actividad seleccionada no existe.", 404);
        }

        $existeAsoc = $db->prepare("SELECT 1 FROM asociados WHERE idAsociado = :id");
        $existeAsoc->execute([':id' => $idAsociado]);
        if (!$existeAsoc->fetchColumn()) {
            throw new Exception("No se encontró la cuenta del asociado.", 404);
        }

        $duplicado = $db->prepare("
            SELECT idParticipacion
            FROM actividades_asociado
            WHERE idActividad = :idAct AND idAsociado = :idAsoc
            LIMIT 1
        ");
        $duplicado->execute([':idAct' => $idActividad, ':idAsoc' => $idAsociado]);
        if ($duplicado->fetchColumn()) {
            throw new Exception("Ya te encuentras inscrito en esta actividad.", 409);
        }

        $stmt = $db->prepare("
            INSERT INTO actividades_asociado (idAsociado, idActividad)
            VALUES (:idAsoc, :idAct)
        ");
        return $stmt->execute([':idAsoc' => $idAsociado, ':idAct' => $idActividad]);
    }

    public function cancelarInscripcion(int $idActividad, int $idAsociado): bool {
        $db = $this->obtenerConexion();
        $this->asegurarTablaInscripciones($db);

        $stmt = $db->prepare("
            DELETE FROM actividades_asociado
            WHERE idActividad = :idAct AND idAsociado = :idAsoc
        ");
        $stmt->execute([':idAct' => $idActividad, ':idAsoc' => $idAsociado]);
        return $stmt->rowCount() > 0;
    }

    public function obtenerInscritos(int $idActividad): array {
        $db = $this->obtenerConexion();
        $this->asegurarTablaInscripciones($db);

        $stmt = $db->prepare("
            SELECT aa.idParticipacion, a.idAsociado, a.documento, a.nombres, a.apellidos, a.email, a.telefono
            FROM actividades_asociado aa
            INNER JOIN asociados a ON aa.idAsociado = a.idAsociado
            WHERE aa.idActividad = :idAct
            ORDER BY aa.idParticipacion DESC
        ");
        $stmt->execute([':idAct' => $idActividad]);
        return $stmt->fetchAll();
    }

    public function guardar(array $datos): bool {
        $db = $this->obtenerConexion();
        $colRecaudo = $this->detectarColumnaRecaudo($db);
        $recaudo = $datos['totalRecaudado'] ?? $datos['totalRecaudo'] ?? 0;

        $sql = "INSERT INTO actividades (nombreActividad, fechaEvento, municipio, {$colRecaudo})
                VALUES (:nombreActividad, :fechaEvento, :municipio, :recaudo)";

        return $db->prepare($sql)->execute([
            ':nombreActividad' => $datos['nombreActividad'],
            ':fechaEvento'     => $datos['fechaEvento'],
            ':municipio'       => $datos['municipio'],
            ':recaudo'         => $recaudo
        ]);
    }

    public function eliminar(int $id): bool {
        $db = $this->obtenerConexion();
        $consulta = $db->prepare("DELETE FROM actividades WHERE idActividad = :idActividad");
        $consulta->execute([':idActividad' => $id]);
        return $consulta->rowCount() > 0;
    }

    public function editar(array $datos): bool {
        $db = $this->obtenerConexion();
        $colRecaudo = $this->detectarColumnaRecaudo($db);
        $recaudo = $datos['totalRecaudado'] ?? $datos['totalRecaudo'] ?? 0;

        $sql = "UPDATE actividades
                SET nombreActividad = :nombreActividad,
                    fechaEvento = :fechaEvento,
                    municipio = :municipio,
                    {$colRecaudo} = :recaudo
                WHERE idActividad = :idActividad";

        $consulta = $db->prepare($sql);
        $ok = $consulta->execute([
            ':nombreActividad' => $datos['nombreActividad'],
            ':fechaEvento'     => $datos['fechaEvento'],
            ':municipio'       => $datos['municipio'],
            ':recaudo'         => $recaudo,
            ':idActividad'     => $datos['idActividad']
        ]);

        if (!$ok) {
            return false;
        }
        if ($consulta->rowCount() > 0) {
            return true;
        }

        $verificar = $db->prepare("SELECT 1 FROM actividades WHERE idActividad = :idActividad");
        $verificar->execute([':idActividad' => $datos['idActividad']]);
        return (bool)$verificar->fetchColumn();
    }
}