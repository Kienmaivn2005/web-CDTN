(() => {
    const widget = document.querySelector('.ai-chatbot')
    if (!widget)
        return

    const toggleButton = widget.querySelector('.ai-chatbot__toggle')
    const closeButton = widget.querySelector('.ai-chatbot__close')
    const panel = widget.querySelector('.ai-chatbot__panel')
    const messagesContainer = widget.querySelector('.ai-chatbot__messages')
    const suggestions = widget.querySelector('.ai-chatbot__suggestions')
    const form = widget.querySelector('.ai-chatbot__form')
    const textInput = form.querySelector('textarea')
    const sendButton = form.querySelector('button')
    const conversation = []

    function addText(parent, tagName, className, value) {
        const element = document.createElement(tagName)
        if (className)
            element.className = className
        element.textContent = value
        parent.appendChild(element)
        return element
    }

    function scrollToLatest() {
        messagesContainer.scrollTop = messagesContainer.scrollHeight
    }

    function addList(parent, heading, items) {
        if (!Array.isArray(items) || !items.length)
            return

        addText(parent, 'h4', '', heading)
        const list = document.createElement('ul')
        items.forEach(item => addText(list, 'li', '', item))
        parent.appendChild(list)
    }

    function addSources(parent, sources) {
        if (!Array.isArray(sources) || !sources.length)
            return

        const sourceList = document.createElement('div')
        sourceList.className = 'ai-chatbot__sources'
        addText(sourceList, 'strong', '', 'Nguồn tham khảo')
        const list = document.createElement('ul')

        sources.slice(0, 5).forEach(source => {
            if (!source || typeof source.url !== 'string' || typeof source.title !== 'string')
                return

            try {
                const url = new URL(source.url)
                if (url.protocol !== 'https:')
                    return

                const item = document.createElement('li')
                const link = addText(item, 'a', '', source.title)
                link.href = url.href
                link.target = '_blank'
                link.rel = 'noopener noreferrer'
                list.appendChild(item)
            } catch {
                return
            }
        })

        if (list.childElementCount) {
            sourceList.appendChild(list)
            parent.appendChild(sourceList)
        }
    }

    function normalizeSpecName(value) {
        return String(value)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[đĐ]/g, 'd')
            .toLowerCase()
    }

    function getProductSpec(product, terms) {
        const specs = Array.isArray(product.specs) ? product.specs : []
        const spec = specs.find(item => {
            const name = normalizeSpecName(item.name)
            return terms.some(term => name.includes(term))
        })

        return spec
            ? `${spec.value}${spec.unit ? ` ${spec.unit}` : ''}`
            : 'Chưa có dữ liệu'
    }

    function addComparison(parent, products) {
        if (products.length < 2)
            return

        const comparison = document.createElement('details')
        comparison.className = 'ai-chatbot__comparison'
        addText(comparison, 'summary', '', 'So sánh nhanh các sản phẩm')

        const scrollContainer = document.createElement('div')
        scrollContainer.className = 'ai-chatbot__comparison-scroll'
        const table = document.createElement('table')
        table.className = 'ai-chatbot__comparison-table'
        const caption = document.createElement('caption')
        caption.textContent = 'So sánh giá và thông số sản phẩm'
        table.appendChild(caption)

        const header = document.createElement('tr')
        addText(header, 'th', '', 'Tiêu chí').scope = 'col'
        products.forEach(product => {
            const cell = addText(header, 'th', '', product.name)
            cell.scope = 'col'
        })
        const head = document.createElement('thead')
        head.appendChild(header)
        table.appendChild(head)

        const rows = [
            { label: 'Giá bán', value: product => `${new Intl.NumberFormat('vi-VN').format(product.priceVnd)}đ` },
            { label: 'Còn hàng', value: product => `${product.stockCount} sản phẩm` },
            { label: 'CPU / chip', terms: ['cpu', 'chip', 'vi xu ly'] },
            { label: 'RAM', terms: ['ram', 'bo nho ram'] },
            { label: 'Ổ cứng', terms: ['o cung', 'ssd', 'bo nho trong'] },
            { label: 'Đồ họa', terms: ['card man hinh', 'gpu', 'do hoa'] },
            { label: 'Màn hình', terms: ['man hinh'] },
        ]
        const body = document.createElement('tbody')
        rows.forEach(row => {
            const tableRow = document.createElement('tr')
            const label = addText(tableRow, 'th', '', row.label)
            label.scope = 'row'
            products.forEach(product => {
                const value = row.value
                    ? row.value(product)
                    : getProductSpec(product, row.terms)
                addText(tableRow, 'td', '', value)
            })
            body.appendChild(tableRow)
        })
        table.appendChild(body)
        scrollContainer.appendChild(table)
        comparison.appendChild(scrollContainer)
        parent.appendChild(comparison)
    }

    function addProductCard(parent, product) {
        const card = document.createElement('article')
        card.className = 'ai-chatbot__product'

        const heading = document.createElement('div')
        heading.className = 'ai-chatbot__product-heading'
        if (product.imageUrl) {
            const image = document.createElement('img')
            image.className = 'ai-chatbot__product-image'
            image.src = product.imageUrl
            image.alt = ''
            image.loading = 'lazy'
            heading.appendChild(image)
        }

        const title = document.createElement('div')
        addText(title, 'div', 'ai-chatbot__product-title', product.name)
        addText(title, 'div', 'ai-chatbot__product-variant', `${product.category} · ${product.variant}`)
        addText(title, 'div', 'ai-chatbot__product-stock', `Còn ${product.stockCount} sản phẩm`)
        const price = addText(
            title,
            'div',
            'ai-chatbot__product-price',
            `${new Intl.NumberFormat('vi-VN').format(product.priceVnd)}đ`
        )
        if (product.originalPriceVnd > product.priceVnd) {
            addText(
                price,
                'span',
                'ai-chatbot__product-old-price',
                `${new Intl.NumberFormat('vi-VN').format(product.originalPriceVnd)}đ`
            )
        }
        heading.appendChild(title)
        card.appendChild(heading)

        addText(card, 'p', 'ai-chatbot__product-reason', product.reason)
        if (Array.isArray(product.specs) && product.specs.length) {
            const specs = product.specs.slice(0, 5)
                .map(spec => `${spec.name}: ${spec.value}${spec.unit ? ` ${spec.unit}` : ''}`)
            addList(card, 'Cấu hình / thông số', specs)
        }
        addList(card, 'Ưu điểm', product.pros)
        addList(card, 'Điểm cần cân nhắc', product.cons)

        const link = document.createElement('a')
        link.className = 'ai-chatbot__product-link'
        link.href = product.productUrl
        link.textContent = 'Xem sản phẩm'
        card.appendChild(link)
        parent.appendChild(card)
    }

    function addMessage(role, text, recommendations, isError, sources) {
        const message = document.createElement('div')
        message.className = `ai-chatbot__message ai-chatbot__message--${role}${isError ? ' ai-chatbot__message--error' : ''}`
        addText(message, 'p', '', text)

        addSources(message, sources)

        if (Array.isArray(recommendations) && recommendations.length) {
            const products = document.createElement('div')
            products.className = 'ai-chatbot__products'
            recommendations.forEach(product => addProductCard(products, product))
            addComparison(products, recommendations)
            message.appendChild(products)
        }

        messagesContainer.appendChild(message)
        scrollToLatest()
        return message
    }

    function setPanelOpen(isOpen) {
        panel.hidden = !isOpen
        toggleButton.setAttribute('aria-expanded', String(isOpen))
        if (isOpen)
            textInput.focus()
    }

    async function sendMessage(value) {
        const content = value.trim()
        if (!content || sendButton.disabled)
            return

        addMessage('user', content)
        suggestions.hidden = true
        textInput.value = ''
        textInput.disabled = true
        sendButton.disabled = true

        const context = [...conversation, { role: 'user', content }].slice(-10)
        while (context.length && context[0].role !== 'user')
            context.shift()

        const loadingMessage = addMessage('assistant', 'Đang tìm thông tin và soạn câu trả lời...')

        try {
            const response = await fetch('/chatbot/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: context }),
            })
            const result = await response.json()
            if (!response.ok)
                throw new Error(result.error || 'Không thể kết nối chatbot.')

            loadingMessage.remove()
            addMessage('assistant', result.reply, result.recommendations, false, result.sources)
            conversation.push(
                { role: 'user', content },
                { role: 'assistant', content: result.reply }
            )
            if (conversation.length > 10)
                conversation.splice(0, conversation.length - 10)
        } catch (error) {
            loadingMessage.remove()
            addMessage('assistant', error.message || 'Chatbot đang gặp sự cố. Vui lòng thử lại.', null, true)
        } finally {
            textInput.disabled = false
            sendButton.disabled = false
            textInput.focus()
        }
    }

    toggleButton.addEventListener('click', () => setPanelOpen(panel.hidden))
    closeButton.addEventListener('click', () => setPanelOpen(false))
    form.addEventListener('submit', event => {
        event.preventDefault()
        sendMessage(textInput.value)
    })
    textInput.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            form.requestSubmit()
        }
    })
    suggestions.addEventListener('click', event => {
        const button = event.target.closest('button')
        if (button)
            sendMessage(button.textContent)
    })
})()
