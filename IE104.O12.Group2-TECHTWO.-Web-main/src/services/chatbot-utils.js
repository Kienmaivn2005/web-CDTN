function normalizeText(value) {
    return String(value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[đĐ]/g, 'd')
        .toLowerCase()
}

function parseLocalizedNumber(value) {
    const groups = value.replace(/\s/g, '').split(/[.,]/)
    if (groups.length > 1 && groups.slice(1).every(group => group.length === 3))
        return Number(groups.join(''))

    return Number(value.replace(/\./g, '').replace(',', '.'))
}

function parseBudgetVnd(text) {
    const explicitAmount = String(text).match(
        /(\d[\d.,]*)\s*(triệu|tr|million|nghìn|ngàn|vnd|vnđ|đồng|đ|k|m)(?=$|[\s/.,;:!?])/i
    )

    if (explicitAmount) {
        const amount = parseLocalizedNumber(explicitAmount[1])
        const unit = normalizeText(explicitAmount[2])
        const multiplier = ['trieu', 'tr', 'million', 'm'].includes(unit)
            ? 1000000
            : ['nghin', 'ngan', 'k'].includes(unit)
                ? 1000
                : 1
        const budget = Math.round(amount * multiplier)
        return Number.isSafeInteger(budget) && budget > 0 ? budget : null
    }

    const groupedAmount = String(text).match(/(?:^|\D)(\d{1,3}(?:[.,]\d{3})+)(?:\s*(?:vnd|vnđ|đồng|đ))?(?:$|\D)/i)
    if (groupedAmount) {
        const budget = parseLocalizedNumber(groupedAmount[1])
        return Number.isSafeInteger(budget) && budget > 0 ? budget : null
    }

    return null
}

function getLatestBudget(messages) {
    let budget = null

    for (const message of messages) {
        const amount = parseBudgetVnd(message)
        if (!amount)
            continue

        const normalizedMessage = normalizeText(message)
        const amountIndex = normalizedMessage.search(/\d/)
        const adjustmentContext = amountIndex < 0
            ? normalizedMessage
            : normalizedMessage.slice(0, amountIndex)
        const decrease = /\b(giam them|bot them|tru di)\b/.test(adjustmentContext)
        const increase = !decrease &&
            /\b(tang them|cong them|them vao|them nua|them)\b/.test(adjustmentContext)

        if (budget && (increase || decrease)) {
            const adjustedBudget = budget + (increase ? amount : -amount)
            if (Number.isSafeInteger(adjustedBudget) && adjustedBudget > 0)
                budget = adjustedBudget
        } else {
            budget = amount
        }
    }

    return budget
}

const categoryAliases = [
    { match: /\b(tablet|ipad)\b|may tinh bang/, category: 'tablet' },
    { match: /\b(laptop|notebook|pc)\b|may tinh xach tay/, category: 'laptop' },
    { match: /\b(iphone|smartphone)\b|dien thoai/, category: 'dien thoai' },
    { match: /\b(tv|tivi|television)\b/, category: 'tivi' },
    { match: /may lanh|dieu hoa/, category: 'may lanh' },
    { match: /may giat/, category: 'may giat' },
    { match: /tu lanh/, category: 'tu lanh' },
    { match: /noi chien/, category: 'noi chien' },
    { match: /noi com/, category: 'noi com' },
    { match: /may in/, category: 'may in' },
    { match: /may say/, category: 'may say' },
    { match: /may loc nuoc/, category: 'may loc nuoc' },
    { match: /quat dieu hoa/, category: 'quat dieu hoa' },
    { match: /\bquat\b/, category: 'quat' },
    { match: /bep hong ngoai/, category: 'bep hong ngoai' },
    { match: /\bbep tu\b/, category: 'bep tu' },
    { match: /bep dien/, category: 'bep dien' },
    { match: /bep ga/, category: 'bep ga' },
    { match: /binh dun sieu toc/, category: 'binh dun sieu toc' },
    { match: /may xay sinh to/, category: 'may xay sinh to' },
    { match: /may ep trai cay/, category: 'may ep trai cay' },
    { match: /tu dong/, category: 'tu dong' },
    { match: /may nuoc nong/, category: 'may nuoc nong' },
    { match: /may loc khong khi/, category: 'may loc khong khi' },
]

function findCategoryId(text, categories) {
    const normalizedText = normalizeText(text)

    for (const alias of categoryAliases) {
        if (!alias.match.test(normalizedText))
            continue

        const category = categories.find(item =>
            normalizeText(item.category_name).includes(alias.category)
        )
        if (category)
            return category.category_id
    }

    for (const category of categories) {
        const terms = normalizeText(category.category_name)
            .split(',')
            .map(term => term.trim())
            .filter(term => term.length >= 5)
        if (terms.some(term => normalizedText.includes(term)))
            return category.category_id
    }

    return null
}

function getLatestCategoryId(messages, categories) {
    for (let index = messages.length - 1; index >= 0; index--) {
        const categoryId = findCategoryId(messages[index], categories)
        if (categoryId)
            return categoryId
    }

    return null
}

module.exports = {
    findCategoryId,
    getLatestBudget,
    getLatestCategoryId,
    normalizeText,
    parseBudgetVnd,
}
