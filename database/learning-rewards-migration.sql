USE ogrenai;

CREATE TABLE IF NOT EXISTS student_xp_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    student_id BIGINT UNSIGNED NOT NULL,
    lesson_id BIGINT UNSIGNED NULL,
    event_key VARCHAR(100) NOT NULL,
    event_type VARCHAR(32) NOT NULL,
    points SMALLINT UNSIGNED NOT NULL,
    metadata JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_student_xp_event (student_id, event_key),
    KEY idx_student_xp_recent (student_id, created_at),
    KEY idx_student_xp_activity (student_id, lesson_id, event_type, created_at),
    CONSTRAINT fk_student_xp_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_student_xp_lesson FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
) ENGINE=InnoDB;
