<?php
declare(strict_types=1);

function start_app_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    session_set_cookie_params([
        'httponly' => true,
        'secure' => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'samesite' => 'Lax',
    ]);
    session_start();
}

function database(): PDO
{
    static $connection;
    if ($connection instanceof PDO) {
        return $connection;
    }

    $host = getenv('DB_HOST') ?: '127.0.0.1';
    $port = getenv('DB_PORT') ?: '3306';
    $name = getenv('DB_NAME') ?: 'ogrenai';
    $user = getenv('DB_USER') ?: 'root';
    $password = getenv('DB_PASSWORD');

    $connection = new PDO(
        "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4",
        $user,
        $password === false ? '' : $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );

    return $connection;
}

function json_response(array $payload, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}

function require_student(): int
{
    start_app_session();
    if (!isset($_SESSION['student_id'])) {
        throw new RuntimeException('Bu işlem için önce hesabına giriş yapmalısın.', 401);
    }

    return (int) $_SESSION['student_id'];
}

function api_input(): array
{
    $raw = file_get_contents('php://input');
    $input = json_decode($raw === false ? '' : $raw, true);
    if (!is_array($input)) {
        throw new InvalidArgumentException('İstek verisi geçerli bir JSON olmalı.');
    }

    return $input;
}

function public_user(): ?array
{
    start_app_session();
    if (!isset($_SESSION['student_id'], $_SESSION['student_name'])) {
        return null;
    }

    return [
        'id' => (int) $_SESSION['student_id'],
        'name' => (string) $_SESSION['student_name'],
    ];
}

function handle_api_request(): void
{
    try {
        $action = (string) $_GET['action'];
        $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
        $db = database();

        if ($action === 'bootstrap' && $method === 'GET') {
            $courses = $db->query(
                'SELECT c.id, c.title, c.description, c.category, c.color, c.icon,
                    COUNT(DISTINCT l.id) AS lesson_count
                 FROM courses c
                 LEFT JOIN lessons l ON l.course_id = c.id
                 GROUP BY c.id
                 ORDER BY c.id'
            )->fetchAll();
            json_response(['user' => public_user(), 'courses' => $courses]);
            return;
        }

        if ($action === 'course' && $method === 'GET') {
            $courseId = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
            if (!$courseId) {
                throw new InvalidArgumentException('Geçerli bir ders seçmelisin.');
            }
            $statement = $db->prepare('SELECT id, title, description, category, color, icon FROM courses WHERE id = ?');
            $statement->execute([$courseId]);
            $course = $statement->fetch();
            if (!$course) {
                throw new RuntimeException('Ders bulunamadı.', 404);
            }
            $statement = $db->prepare('SELECT id, title, content, duration_minutes FROM lessons WHERE course_id = ? ORDER BY sort_order, id');
            $statement->execute([$courseId]);
            $course['lessons'] = $statement->fetchAll();
            json_response(['course' => $course]);
            return;
        }

        if ($action === 'account' && $method === 'GET') {
            $studentId = require_student();
            $statement = $db->prepare('SELECT id, name, email, created_at FROM students WHERE id = ?');
            $statement->execute([$studentId]);
            $student = $statement->fetch();
            if (!$student) {
                throw new RuntimeException('Hesap bulunamadı.', 404);
            }

            $statement = $db->prepare(
                'SELECT c.title AS course_title, qa.score, qa.total_questions, qa.attempted_at
                 FROM quiz_attempts qa
                 INNER JOIN courses c ON c.id = qa.course_id
                 WHERE qa.student_id = ?
                 ORDER BY qa.attempted_at DESC, qa.id DESC
                 LIMIT 10'
            );
            $statement->execute([$studentId]);
            json_response(['account' => $student, 'attempts' => $statement->fetchAll()]);
            return;
        }

        $input = api_input();

        if ($action === 'register' && $method === 'POST') {
            $name = trim((string) ($input['name'] ?? ''));
            $email = filter_var(trim((string) ($input['email'] ?? '')), FILTER_VALIDATE_EMAIL);
            $password = (string) ($input['password'] ?? '');
            if (mb_strlen($name) < 2 || mb_strlen($name) > 100 || !$email || strlen($password) < 8) {
                throw new InvalidArgumentException('Adını, geçerli bir e-posta adresini ve en az 8 karakterli bir şifreyi kontrol et.');
            }

            try {
                $statement = $db->prepare('INSERT INTO students (name, email, password_hash) VALUES (?, ?, ?)');
                $statement->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT)]);
            } catch (PDOException $error) {
                if ($error->getCode() === '23000') {
                    throw new RuntimeException('Bu e-posta adresiyle zaten bir hesap bulunuyor.', 409);
                }
                throw $error;
            }

            start_app_session();
            session_regenerate_id(true);
            $_SESSION['student_id'] = (int) $db->lastInsertId();
            $_SESSION['student_name'] = $name;
            json_response(['user' => public_user()], 201);
            return;
        }

        if ($action === 'login' && $method === 'POST') {
            $email = filter_var(trim((string) ($input['email'] ?? '')), FILTER_VALIDATE_EMAIL);
            $password = (string) ($input['password'] ?? '');
            if (!$email || $password === '') {
                throw new InvalidArgumentException('E-posta adresini ve şifreni kontrol et.');
            }
            $statement = $db->prepare('SELECT id, name, password_hash FROM students WHERE email = ?');
            $statement->execute([$email]);
            $student = $statement->fetch();
            if (!$student || !password_verify($password, $student['password_hash'])) {
                throw new RuntimeException('E-posta adresi veya şifre hatalı.', 401);
            }
            start_app_session();
            session_regenerate_id(true);
            $_SESSION['student_id'] = (int) $student['id'];
            $_SESSION['student_name'] = $student['name'];
            json_response(['user' => public_user()]);
            return;
        }

        if ($action === 'logout' && $method === 'POST') {
            start_app_session();
            $_SESSION = [];
            if (ini_get('session.use_cookies')) {
                $params = session_get_cookie_params();
                setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
            }
            session_destroy();
            json_response(['user' => null]);
            return;
        }

        if ($action === 'quiz' && $method === 'GET') {
            require_student();
            $courseId = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
            if (!$courseId) {
                throw new InvalidArgumentException('Geçerli bir ders seçmelisin.');
            }
            $statement = $db->prepare('SELECT id, prompt, option_a, option_b, option_c, option_d FROM quiz_questions WHERE course_id = ? ORDER BY id');
            $statement->execute([$courseId]);
            $questions = array_map(static function (array $question): array {
                return [
                    'id' => (int) $question['id'],
                    'prompt' => $question['prompt'],
                    'options' => [$question['option_a'], $question['option_b'], $question['option_c'], $question['option_d']],
                ];
            }, $statement->fetchAll());
            if ($questions === []) {
                throw new RuntimeException('Bu ders için henüz sınav sorusu eklenmemiş.', 404);
            }
            json_response(['questions' => $questions]);
            return;
        }

        if ($action === 'submit-quiz' && $method === 'POST') {
            $studentId = require_student();
            $courseId = filter_var($input['courseId'] ?? null, FILTER_VALIDATE_INT);
            $answers = $input['answers'] ?? null;
            if (!$courseId || !is_array($answers)) {
                throw new InvalidArgumentException('Sınav yanıtları geçerli değil.');
            }
            $statement = $db->prepare('SELECT id, correct_option FROM quiz_questions WHERE course_id = ? ORDER BY id');
            $statement->execute([$courseId]);
            $questions = $statement->fetchAll();
            if ($questions === []) {
                throw new RuntimeException('Bu ders için henüz sınav sorusu eklenmemiş.', 404);
            }
            $correct = 0;
            $results = [];
            foreach ($questions as $question) {
                $answer = $answers[(string) $question['id']] ?? null;
                $isCorrect = is_int($answer) && $answer === (int) $question['correct_option'];
                if ($isCorrect) {
                    $correct++;
                }
                $results[] = ['questionId' => (int) $question['id'], 'correct' => $isCorrect];
            }
            $score = (int) round(($correct / count($questions)) * 100);
            $statement = $db->prepare('INSERT INTO quiz_attempts (student_id, course_id, score, total_questions) VALUES (?, ?, ?, ?)');
            $statement->execute([$studentId, $courseId, $score, count($questions)]);
            json_response(['score' => $score, 'correct' => $correct, 'total' => count($questions), 'results' => $results]);
            return;
        }

        if ($action === 'explain' && $method === 'POST') {
            require_student();
            $topic = trim((string) ($input['topic'] ?? ''));
            if ($topic === '' || mb_strlen($topic) > 1000) {
                throw new InvalidArgumentException('Konu 1 ile 1000 karakter arasında olmalı.');
            }
            json_response(['answer' => request_ai_explanation($topic)]);
            return;
        }

        json_response(['error' => 'İstenen işlem bulunamadı.'], 404);
    } catch (InvalidArgumentException $error) {
        json_response(['error' => $error->getMessage()], 422);
    } catch (PDOException $error) {
        error_log((string) $error);
        json_response(['error' => 'Veritabanı işlemi tamamlanamadı. Bağlantı ayarlarını ve veritabanı şemasını kontrol et.'], 500);
    } catch (RuntimeException $error) {
        $status = $error->getCode();
        json_response(['error' => $error->getMessage()], $status >= 400 && $status <= 599 ? $status : 400);
    } catch (Throwable $error) {
        error_log((string) $error);
        json_response(['error' => 'Sunucu işlemi tamamlayamadı. Veritabanı bağlantısını ve sunucu günlüklerini kontrol et.'], 500);
    }
}

function request_ai_explanation(string $topic): string
{
    $apiKey = getenv('AI_API_KEY');
    if ($apiKey === false || $apiKey === '') {
        throw new RuntimeException('AI öğretmenini etkinleştirmek için AI_API_KEY ayarlanmalı.', 503);
    }
    if (!function_exists('curl_init')) {
        throw new RuntimeException('AI açıklamaları için PHP cURL eklentisi gerekli.', 503);
    }

    $endpoint = getenv('AI_API_URL') ?: 'https://api.openai.com/v1/chat/completions';
    $model = getenv('AI_MODEL') ?: 'gpt-4o-mini';
    $curl = curl_init($endpoint);
    if ($curl === false) {
        throw new RuntimeException('AI servisine bağlantı başlatılamadı.', 503);
    }
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 45,
        CURLOPT_HTTPHEADER => [
            'Authorization: Bearer ' . $apiKey,
            'Content-Type: application/json',
        ],
        CURLOPT_POSTFIELDS => json_encode([
            'model' => $model,
            'messages' => [
                ['role' => 'system', 'content' => 'Türkçe konuşan sabırlı bir eğitim asistanısın. Konuları yaşa uygun, açık ve adım adım anlat; kısa bir örnek ver ve öğrenciyi soru sormaya teşvik et.'],
                ['role' => 'user', 'content' => $topic],
            ],
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
    ]);
    $body = curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    $curlError = curl_error($curl);
    curl_close($curl);
    if ($body === false) {
        error_log('AI request failed: ' . $curlError);
        throw new RuntimeException('AI servisine şu anda ulaşılamıyor. Biraz sonra tekrar dene.', 503);
    }
    $response = json_decode($body, true);
    if ($status < 200 || $status >= 300 || !is_array($response)) {
        error_log('AI service returned HTTP ' . $status);
        throw new RuntimeException('AI açıklaması alınamadı. API ayarlarını kontrol edip tekrar dene.', 502);
    }
    $answer = $response['choices'][0]['message']['content'] ?? null;
    if (!is_string($answer) || trim($answer) === '') {
        throw new RuntimeException('AI servisi boş bir açıklama döndürdü. Tekrar deneyebilirsin.', 502);
    }

    return $answer;
}
