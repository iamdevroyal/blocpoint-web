/**
 * Phone number normalization utilities.
 *
 * The backend validates phone against the Nigerian regex:
 *   /^(\+234|0)[789][01]\d{8}$/
 *
 * The frontend filterNumeric helper strips non-digits (including '+'),
 * so we normalize before sending to the API.
 */

/**
 * Normalizes a raw phone string to the +234XXXXXXXXXX format.
 *
 * Handles:
 *  - "+2348012345678" → "+2348012345678" (already correct)
 *  - "2348012345678"  → "+2348012345678" (missing leading +)
 *  - "08012345678"    → "+2348012345678" (local 0XX format)
 *  - "8012345678"     → "+2348012345678" (no prefix at all)
 *
 * @param {string} raw  Raw phone string, may contain non-digits
 * @returns {string}    Normalized phone in +234 format, or the raw value
 *                      if it cannot be parsed (let backend validation handle it)
 */
export function normalizePhone(raw) {
    if (!raw) return raw

    // Strip everything except digits
    const digits = raw.replace(/\D/g, '')

    if (digits.startsWith('234') && digits.length === 13) {
        return `+${digits}`
    }

    if (digits.startsWith('0') && digits.length === 11) {
        return `+234${digits.slice(1)}`
    }

    if (digits.length === 10) {
        // Assume missing leading 0 (e.g. "8012345678")
        return `+234${digits}`
    }

    // Fallback — return as-is with + if it starts with 234
    return digits.startsWith('234') ? `+${digits}` : raw
}

const NG_PREFIX_MAP = {
    MTN: [
        '0803', '0806', '0703', '0706', '0810', '0813', '0814', '0816',
        '0903', '0906', '0913', '0916', '07025', '07026', '0704',
    ],
    Airtel: [
        '0802', '0808', '0708', '0812', '0701', '0901', '0902', '0904',
        '0907', '0912', '0911',
    ],
    Glo: [
        '0805', '0807', '0705', '0811', '0815', '0905', '0915',
    ],
    '9mobile': [
        '0809', '0817', '0818', '0909', '0908',
    ],
}

/**
 * Detects a Nigerian mobile network name ('MTN' | 'Airtel' | 'Glo' | '9mobile' | null)
 * from a partial or full phone number.
 */
export function detectNgNetwork(raw) {
    if (!raw) return null
    let digits = String(raw).replace(/\D/g, '')
    if (digits.startsWith('234') && digits.length >= 6) {
        digits = '0' + digits.slice(3)
    } else if (/^[789]/.test(digits) && digits.length >= 3) {
        digits = '0' + digits
    }
    if (digits.length < 4) return null

    for (const [network, prefixes] of Object.entries(NG_PREFIX_MAP)) {
        for (const p of prefixes) {
            if (digits.startsWith(p)) return network
        }
    }
    return null
}
