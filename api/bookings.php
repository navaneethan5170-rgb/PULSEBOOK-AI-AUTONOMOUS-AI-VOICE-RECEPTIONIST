<?php
declare(strict_types=1);

function reply(int $code, array $payload): never {
    header('Content-Type: application/json; charset=utf-8');
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function db(): PDO {
    $pdo = new PDO('mysql:host=localhost;charset=utf8mb4', 'root', '', [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('CREATE DATABASE IF NOT EXISTS `technova_ai_assistant` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    $pdo->exec('USE `technova_ai_assistant`');
    $pdo->exec('
        CREATE TABLE IF NOT EXISTS `appointments` (
            `id`         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            `ref_code`   VARCHAR(20)  NOT NULL,
            `industry`   VARCHAR(32)  NOT NULL DEFAULT "clinic",
            `name`       VARCHAR(80)  NOT NULL,
            `email`      VARCHAR(120) NOT NULL,
            `phone`      VARCHAR(30)  NOT NULL,
            `service`    VARCHAR(100) NOT NULL,
            `appt_date`  DATE         NOT NULL,
            `appt_slot`  VARCHAR(20)  NOT NULL,
            `intent`     VARCHAR(16)  NOT NULL DEFAULT "Hot",
            `score`      TINYINT UNSIGNED NOT NULL DEFAULT 92,
            `source`     VARCHAR(32)  NOT NULL DEFAULT "Scheduler",
            `notes`      TEXT         NOT NULL,
            `created_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY `uniq_date_slot` (`appt_date`, `appt_slot`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ');

    $count = (int) $pdo->query('SELECT COUNT(*) FROM appointments')->fetchColumn();
    if ($count === 0) {
        $today = new DateTimeImmutable('today');
        $d1 = $today->modify('+1 day')->format('Y-m-d');
        $d2 = $today->modify('+2 days')->format('Y-m-d');
        $seed = $pdo->prepare('
            INSERT INTO appointments (ref_code, industry, name, email, phone, service, appt_date, appt_slot, intent, score, source, notes)
            VALUES (:ref, :ind, :name, :email, :phone, :svc, :dt, :slot, :intent, :score, :src, :notes)
        ');
        $samples = [
            ['ref' => 'APT-1041', 'ind' => 'clinic', 'name' => 'Priya Dharshini', 'email' => 'priya.d@example.com', 'phone' => '+91 98401 22110', 'svc' => 'Dental Consultation & Scan', 'dt' => $d1, 'slot' => '10:30 AM', 'intent' => 'Booked', 'score' => 96, 'src' => 'AI Chat', 'notes' => 'Qualified via AI triage: routine checkup + digital X-ray requested.'],
            ['ref' => 'APT-1042', 'ind' => 'realestate', 'name' => 'Karthik Subramanian', 'email' => 'karthik.s@example.com', 'phone' => '+91 97890 54321', 'svc' => 'Private Villa Site Tour', 'dt' => $d1, 'slot' => '03:00 PM', 'intent' => 'Hot', 'score' => 94, 'src' => 'AI Chat', 'notes' => 'Budget ₹85L–₹1.2Cr, ready for site visit tomorrow afternoon.'],
            ['ref' => 'APT-1043', 'ind' => 'consulting', 'name' => 'Meenakshi Sundaram', 'email' => 'meenakshi@example.com', 'phone' => '+91 94431 11890', 'svc' => 'Automation Strategy Audit', 'dt' => $d2, 'slot' => '11:30 AM', 'intent' => 'Booked', 'score' => 89, 'src' => 'Scheduler', 'notes' => 'Wants payroll & WhatsApp lead alert automation for 35 staff.'],
        ];
        foreach ($samples as $row) {
            $seed->execute($row);
        }
    }
    return $pdo;
}

function jsonBody(): array {
    $raw = file_get_contents('php://input');
    if ($raw && str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) {
        return json_decode($raw, true) ?: [];
    }
    return $_POST ?: (json_decode((string) $raw, true) ?: []);
}

try {
    $pdo = db();
    $method = $_SERVER['REQUEST_METHOD'];

    if ($method === 'GET') {
        if (($_GET['export'] ?? '') === 'csv') {
            $rows = $pdo->query('SELECT ref_code, industry, name, email, phone, service, appt_date, appt_slot, intent, score, source, notes, created_at FROM appointments ORDER BY id DESC')->fetchAll();
            header('Content-Type: text/csv; charset=utf-8');
            header('Content-Disposition: attachment; filename="pulsebook-crm-leads.csv"');
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Ref', 'Industry', 'Name', 'Email', 'Phone', 'Service', 'Date', 'Slot', 'Intent', 'Score', 'Source', 'Notes', 'Created']);
            foreach ($rows as $r) {
                fputcsv($out, array_values($r));
            }
            fclose($out);
            exit;
        }

        if (!empty($_GET['ref'])) {
            $st = $pdo->prepare('SELECT id, ref_code, industry, name, email, phone, service, appt_date, appt_slot, intent, score, source, notes, created_at FROM appointments WHERE UPPER(ref_code) = UPPER(?) LIMIT 1');
            $st->execute([trim((string) $_GET['ref'])]);
            $row = $st->fetch();
            if (!$row) reply(404, ['ok' => false, 'error' => 'Reference code not found.']);
            reply(200, ['ok' => true, 'appointment' => $row]);
        }

        $date = $_GET['date'] ?? '';
        $rows = $pdo->query('SELECT id, ref_code, industry, name, email, phone, service, appt_date, appt_slot, intent, score, source, notes, created_at FROM appointments ORDER BY id DESC LIMIT 60')->fetchAll();
        $bookedSlots = [];
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            $st = $pdo->prepare('SELECT appt_slot FROM appointments WHERE appt_date = ?');
            $st->execute([$date]);
            $bookedSlots = $st->fetchAll(PDO::FETCH_COLUMN);
        }

        // Batch 7-day booked slot map so AI assistant can reason across all upcoming dates instantaneously
        $availMap = [];
        $today = new DateTimeImmutable('today');
        $dStart = $today->modify('+1 day')->format('Y-m-d');
        $dEnd = $today->modify('+7 days')->format('Y-m-d');
        $mapStmt = $pdo->prepare('SELECT appt_date, appt_slot FROM appointments WHERE appt_date BETWEEN ? AND ?');
        $mapStmt->execute([$dStart, $dEnd]);
        foreach ($mapStmt->fetchAll() as $m) {
            $availMap[$m['appt_date']][] = $m['appt_slot'];
        }

        reply(200, [
            'ok' => true,
            'appointments' => $rows,
            'bookedSlots' => $bookedSlots,
            'bookedByDate' => $availMap,
        ]);
    }

    if ($method === 'POST') {
        $body = jsonBody();
        $name = trim((string) ($body['name'] ?? ''));
        $email = trim((string) ($body['email'] ?? ''));
        $phone = trim((string) ($body['phone'] ?? ''));
        $service = trim((string) ($body['service'] ?? ''));
        $industry = trim((string) ($body['industry'] ?? 'clinic'));
        $date = trim((string) ($body['date'] ?? ''));
        $slot = trim((string) ($body['slot'] ?? ''));
        $source = trim((string) ($body['source'] ?? 'Scheduler'));
        $notes = trim((string) ($body['notes'] ?? ''));
        $score = max(60, min(99, (int) ($body['score'] ?? 92)));

        if ($name === '' || mb_strlen($name) < 2 || mb_strlen($name) > 80) {
            reply(422, ['ok' => false, 'error' => 'Please enter a valid full name.']);
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 120) {
            reply(422, ['ok' => false, 'error' => 'Please enter a valid email address.']);
        }
        if ($phone === '' || mb_strlen($phone) < 7 || mb_strlen($phone) > 30) {
            reply(422, ['ok' => false, 'error' => 'Please enter a valid phone / WhatsApp number.']);
        }
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || $slot === '' || $service === '') {
            reply(422, ['ok' => false, 'error' => 'Please choose a service, date, and time slot.']);
        }

        $check = $pdo->prepare('SELECT id FROM appointments WHERE appt_date = ? AND appt_slot = ?');
        $check->execute([$date, $slot]);
        if ($check->fetchColumn()) {
            reply(409, ['ok' => false, 'error' => 'That time slot was just booked. Please select another open slot.']);
        }

        $ref = 'APT-' . random_int(2000, 9999);
        $ins = $pdo->prepare('
            INSERT INTO appointments (ref_code, industry, name, email, phone, service, appt_date, appt_slot, intent, score, source, notes)
            VALUES (:ref, :ind, :name, :email, :phone, :svc, :dt, :slot, "Booked", :score, :src, :notes)
        ');
        $ins->execute([
            'ref' => $ref,
            'ind' => substr($industry, 0, 32),
            'name' => $name,
            'email' => $email,
            'phone' => $phone,
            'svc' => substr($service, 0, 100),
            'dt' => $date,
            'slot' => substr($slot, 0, 20),
            'score' => $score,
            'src' => substr($source, 0, 32),
            'notes' => mb_substr($notes !== '' ? $notes : 'Confirmed online appointment.', 0, 1000),
        ]);

        reply(200, [
            'ok' => true,
            'id' => (int) $pdo->lastInsertId(),
            'ref_code' => $ref,
        ]);
    }

    if ($method === 'PATCH') {
        $body = jsonBody();
        $ref = trim((string) ($body['ref_code'] ?? ''));
        $date = trim((string) ($body['date'] ?? ''));
        $slot = trim((string) ($body['slot'] ?? ''));
        if ($ref === '' || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || $slot === '') {
            reply(422, ['ok' => false, 'error' => 'Provide ref_code, valid date, and slot to reschedule.']);
        }

        $curStmt = $pdo->prepare('SELECT id FROM appointments WHERE UPPER(ref_code) = UPPER(?) LIMIT 1');
        $curStmt->execute([$ref]);
        $existingId = $curStmt->fetchColumn();
        if (!$existingId) {
            reply(404, ['ok' => false, 'error' => "Booking {$ref} not found."]);
        }

        $clash = $pdo->prepare('SELECT id FROM appointments WHERE appt_date = ? AND appt_slot = ? AND id <> ?');
        $clash->execute([$date, $slot, $existingId]);
        if ($clash->fetchColumn()) {
            reply(409, ['ok' => false, 'error' => "{$slot} on {$date} is already booked. Pick another slot."]);
        }

        $upd = $pdo->prepare('UPDATE appointments SET appt_date = ?, appt_slot = ?, intent = "Booked" WHERE id = ?');
        $upd->execute([$date, substr($slot, 0, 20), $existingId]);
        reply(200, ['ok' => true, 'ref_code' => strtoupper($ref), 'date' => $date, 'slot' => $slot]);
    }

    if ($method === 'DELETE') {
        $body = jsonBody();
        $ref = trim((string) ($_GET['ref'] ?? ($body['ref_code'] ?? '')));
        if ($ref === '') {
            reply(422, ['ok' => false, 'error' => 'Missing appointment reference code.']);
        }
        $del = $pdo->prepare('DELETE FROM appointments WHERE UPPER(ref_code) = UPPER(?)');
        $del->execute([$ref]);
        if ($del->rowCount() === 0) {
            reply(404, ['ok' => false, 'error' => "Booking {$ref} not found."]);
        }
        reply(200, ['ok' => true, 'ref_code' => strtoupper($ref), 'deleted' => true]);
    }

    reply(405, ['ok' => false, 'error' => 'Method not allowed']);
} catch (Throwable $e) {
    error_log($e->getMessage());
    reply(500, ['ok' => false, 'error' => 'Server error processing appointment.']);
}
