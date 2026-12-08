<?php
// Smart Bilingual & Time-Aware Search Parser for SQLite Bus Queries

/**
 * Parse a single time expression (e.g. "6:45", "6.45", "2 pm", "14:20", "6am")
 * into SQL WHERE clauses targeting the `time` column (HH:MM 24h stored format).
 */
function parseTimeTokenToSql(string $token, array &$params, string $prefix = 't'): ?string
{
    $raw = trim(mb_strtolower($token, 'UTF-8'));
    if ($raw === '') {
        return null;
    }

    // 1. Keywords (English & Sinhala)
    if (in_array($raw, ['morning', 'ude', 'උදේ', 'උදෑසන'], true)) {
        $params[':' . $prefix . '_s'] = '04:00';
        $params[':' . $prefix . '_e'] = '12:00';
        return "(time >= :{$prefix}_s AND time < :{$prefix}_e)";
    }
    if (in_array($raw, ['afternoon', 'noon', 'dawal', 'දවල්'], true)) {
        $params[':' . $prefix . '_s'] = '12:00';
        $params[':' . $prefix . '_e'] = '16:00';
        return "(time >= :{$prefix}_s AND time < :{$prefix}_e)";
    }
    if (in_array($raw, ['evening', 'hawasa', 'හවස', 'සවස'], true)) {
        $params[':' . $prefix . '_s'] = '16:00';
        $params[':' . $prefix . '_e'] = '20:00';
        return "(time >= :{$prefix}_s AND time < :{$prefix}_e)";
    }
    if (in_array($raw, ['night', 'midnight', 'rae', 'රෑ', 'රාත්‍රී'], true)) {
        $params[':' . $prefix . '_s'] = '20:00';
        $params[':' . $prefix . '_e'] = '04:00';
        return "(time >= :{$prefix}_s OR time < :{$prefix}_e)";
    }

    // Normalize dots to colons and clean a.m./p.m.
    $norm = str_replace(['.', 'a.m.', 'p.m.', 'a.m', 'p.m'], [':', 'am', 'pm', 'am', 'pm'], $raw);

    // 2. Explicit AM / PM time: e.g. "2 pm", "2:15pm", "6:4 am", "12:30 pm"
    if (preg_match('/^(\d{1,2})(?::(\d{0,2}))?\s*(am|pm)$/', $norm, $m)) {
        $h = (int)$m[1];
        $minPart = $m[2] ?? '';
        $ampm = $m[3];

        if ($h < 1 || $h > 12) {
            return null;
        }
        if ($ampm === 'am') {
            $h24 = ($h === 12) ? 0 : $h;
        } else {
            $h24 = ($h === 12) ? 12 : ($h + 12);
        }

        $hh = str_pad((string)$h24, 2, '0', STR_PAD_LEFT);
        $pattern = $hh . ':' . $minPart . '%';
        $params[':' . $prefix . '_ampm'] = $pattern;
        return "time LIKE :{$prefix}_ampm";
    }

    // 3. Explicit colon time (was : or .): e.g. "6:45", "06:45", "6:4", "6:", "15:15", "15:"
    if (preg_match('/^(\d{1,2}):(\d{0,2})$/', $norm, $m)) {
        $hourStr = $m[1];
        $minPart = $m[2];
        $h = (int)$hourStr;

        if ($h > 23) {
            return null;
        }
        if ($minPart !== '' && strlen($minPart) === 2 && (int)$minPart > 59) {
            return null;
        }

        $hasLeadingZero = (strlen($hourStr) === 2 && $hourStr[0] === '0');
        $hh = str_pad((string)$h, 2, '0', STR_PAD_LEFT);

        // If 13..23 or 00 or explicitly 2-digit with leading zero (like 06:45), match exact 24h prefix
        if ($h >= 13 || $h === 0 || $hasLeadingZero) {
            $params[':' . $prefix . '_24'] = $hh . ':' . $minPart . '%';
            return "time LIKE :{$prefix}_24";
        }

        // Ambiguous 1..12 without leading zero (e.g. "6:45", "2:15", "12:20"): match both AM & PM
        $altH = ($h === 12) ? 0 : ($h + 12);
        $hhAlt = str_pad((string)$altH, 2, '0', STR_PAD_LEFT);
        $params[':' . $prefix . '_12a'] = $hh . ':' . $minPart . '%';
        $params[':' . $prefix . '_12b'] = $hhAlt . ':' . $minPart . '%';
        return "(time LIKE :{$prefix}_12a OR time LIKE :{$prefix}_12b)";
    }

    return null;
}

/**
 * Convert a boundary token into an exact "HH:MM" string for range comparisons.
 */
function parseBoundaryTime(string $token, bool $isEnd = false): ?string
{
    $norm = str_replace(['.', 'a.m.', 'p.m.', 'a.m', 'p.m'], [':', 'am', 'pm', 'am', 'pm'], trim(mb_strtolower($token, 'UTF-8')));
    if (preg_match('/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/', $norm, $m)) {
        $h = (int)$m[1];
        $min = isset($m[2]) && $m[2] !== '' ? (int)$m[2] : ($isEnd ? 59 : 0);
        $ampm = $m[3] ?? '';

        if ($ampm === 'am') {
            if ($h < 1 || $h > 12) return null;
            $h = ($h === 12) ? 0 : $h;
        } elseif ($ampm === 'pm') {
            if ($h < 1 || $h > 12) return null;
            $h = ($h === 12) ? 12 : ($h + 12);
        }

        if ($h < 0 || $h > 23 || $min < 0 || $min > 59) {
            return null;
        }
        return str_pad((string)$h, 2, '0', STR_PAD_LEFT) . ':' . str_pad((string)$min, 2, '0', STR_PAD_LEFT);
    }
    return null;
}

/**
 * Build full smart SQL WHERE clause for a passenger/admin search query.
 */
function buildSmartBusSearchClause(string $search, array &$params): string
{
    $q = trim($search);
    if ($q === '') {
        return '';
    }

    // A. Time range search: e.g. "06:00 - 09:00", "6am - 9am", "2pm to 5pm"
    if (preg_match('/^([0-9:.]+\s*(?:[ap]\.?m\.?)?)\s*(?:-|to|–)\s*([0-9:.]+\s*(?:[ap]\.?m\.?)?)$/i', $q, $rm)) {
        $start = parseBoundaryTime($rm[1], false);
        $end = parseBoundaryTime($rm[2], true);
        if ($start !== null && $end !== null) {
            $params[':rng_s'] = $start;
            $params[':rng_e'] = $end;
            if ($start <= $end) {
                return '(time >= :rng_s AND time <= :rng_e)';
            }
            return '(time >= :rng_s OR time <= :rng_e)';
        }
    }

    // B. Full-string explicit time / keyword query
    $timeSql = parseTimeTokenToSql($q, $params, 'qt');
    if ($timeSql !== null) {
        return $timeSql;
    }

    // C. Compact 4-digit time like "0645" or "1515"
    if (preg_match('/^([01]\d|2[0-3])([0-5]\d)$/', $q, $cm)) {
        $params[':q_cmp_t'] = $cm[1] . ':' . $cm[2] . '%';
        $params[':q_cmp_l'] = '%' . $q . '%';
        return '(time LIKE :q_cmp_t OR route LIKE :q_cmp_l OR bus_number LIKE :q_cmp_l OR booking_phone LIKE :q_cmp_l)';
    }

    // D. Bare 1-2 digit hour / route number (e.g. "6", "06", "14", "03")
    if (preg_match('/^\d{1,2}$/', $q)) {
        $num = (int)$q;
        $hasLeadingZero = (strlen($q) === 2 && $q[0] === '0');
        $params[':q_num_r'] = '%' . $q . '%';
        if ($num >= 0 && $num <= 23) {
            $hh = str_pad((string)$num, 2, '0', STR_PAD_LEFT);
            $params[':q_num_t1'] = $hh . ':%';
            if (!$hasLeadingZero && $num >= 1 && $num <= 12) {
                $alt = ($num === 12) ? 0 : ($num + 12);
                $params[':q_num_t2'] = str_pad((string)$alt, 2, '0', STR_PAD_LEFT) . ':%';
                return '(time LIKE :q_num_t1 OR time LIKE :q_num_t2 OR route LIKE :q_num_r OR bus_number LIKE :q_num_r)';
            }
            return '(time LIKE :q_num_t1 OR route LIKE :q_num_r OR bus_number LIKE :q_num_r)';
        }
    }

    // E. Mixed query: "<text> <time>" e.g. "Colombo 2pm", "Kandy 06:30", "කොළඹ උදේ"
    if (preg_match('/^(.*?)\s+((?:\d{1,2}(?:[:.]\d{0,2})?\s*(?:am|pm|a\.m\.|p\.m\.))|(?:\d{1,2}[:.]\d{1,2})|(?:morning|afternoon|evening|night|උදේ|දවල්|හවස|රෑ))$/iu', $q, $mm)) {
        $textPart = trim($mm[1]);
        $timePart = trim($mm[2]);
        $subTimeSql = parseTimeTokenToSql($timePart, $params, 'mx');
        if ($textPart !== '' && $subTimeSql !== null) {
            $textClause = buildStandardTextSearchClause($textPart, $params, 'mxt');
            return "($textClause AND $subTimeSql)";
        }
    }

    // F. Mixed query reversed: "<time> <text>" e.g. "2pm Colombo", "morning Kandy"
    if (preg_match('/^((?:\d{1,2}(?:[:.]\d{0,2})?\s*(?:am|pm|a\.m\.|p\.m\.))|(?:\d{1,2}[:.]\d{1,2})|(?:morning|afternoon|evening|night|උදේ|දවල්|හවස|රෑ))\s+(.*)$/iu', $q, $rmm)) {
        $timePart = trim($rmm[1]);
        $textPart = trim($rmm[2]);
        $subTimeSql = parseTimeTokenToSql($timePart, $params, 'mxr');
        if ($textPart !== '' && $subTimeSql !== null) {
            $textClause = buildStandardTextSearchClause($textPart, $params, 'mxrt');
            return "($textClause AND $subTimeSql)";
        }
    }

    return buildStandardTextSearchClause($q, $params, 'q');
}

function normalizeSqlTokenBoundary(string $col): string
{
    return "(' ' || replace(replace(replace(replace(replace(replace(replace($col, ',', ' '), '(', ' '), ')', ' '), '-', ' '), '/', ' '), '.', ' '), '|', ' '))";
}

function buildStandardTextSearchClause(string $text, array &$params, string $prefix = 'q'): string
{
    $tokens = preg_split('/\s+/u', trim($text), -1, PREG_SPLIT_NO_EMPTY);
    if (!$tokens) {
        return '';
    }

    $tokenSqls = [];
    foreach ($tokens as $tIdx => $tok) {
        $tok = trim($tok);
        if ($tok === '') {
            continue;
        }
        $isPureAsciiLetters = (bool)preg_match('/^[a-zA-Z]+$/', $tok);
        $clauses = [];

        if ($isPureAsciiLetters) {
            // Word-start matching for English/Latin words so "Galle" matches "Galle", not "Kegalle"
            $boundLike = '% ' . $tok . '%';
            $cols = ['destination', 'via', 'bus_name', 'bus_number', 'operator', 'service_type', 'route', 'search_en'];
            foreach ($cols as $cIdx => $col) {
                $key = ":{$prefix}_{$tIdx}_{$cIdx}";
                $clauses[] = normalizeSqlTokenBoundary($col) . " LIKE $key";
                $params[$key] = $boundLike;
            }
            $origKey = ":{$prefix}_{$tIdx}_orig";
            $clauses[] = "(direction = 'to_embilipitiya' AND " . normalizeSqlTokenBoundary('origin') . " LIKE $origKey)";
            $params[$origKey] = $boundLike;
        } else {
            $like = '%' . $tok . '%';
            // Match destination, via, bus identity, route, service, phone, search_en; only match origin on inbound trips
            $cols = ['time', 'route', 'destination', 'bus_name', 'bus_number', 'operator', 'service_type', 'via', 'booking_phone', 'search_en'];
            foreach ($cols as $cIdx => $col) {
                $key = ":{$prefix}_{$tIdx}_{$cIdx}";
                $clauses[] = "$col LIKE $key";
                $params[$key] = $like;
            }
            $origKey = ":{$prefix}_{$tIdx}_orig";
            $clauses[] = "(direction = 'to_embilipitiya' AND origin LIKE $origKey)";
            $params[$origKey] = $like;
        }

        $tokenSqls[] = '(' . implode(' OR ', $clauses) . ')';
    }

    return count($tokenSqls) > 0 ? ('(' . implode(' AND ', $tokenSqls) . ')') : '';
}
