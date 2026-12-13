const { promisify } = require('util')

const index = require('../../models/customer/index.model')
const general = require('../../models/general.model')

const siteController = () => { }

// [GET] /
siteController.index = async (req, res) => {
    try {
        const [
            header_user,
            header,
            outstandingProducts,
            newProducts,
            discountProducts,
            formatFunction,
        ] = await Promise.all([
            index.header_user(req),
            index.header(req),
            general.getOutstandingProducts(req),
            general.getNewProducts(req),
            general.getDiscountProducts(req),
            general.formatFunction(),
        ])

        res.status(200).render('./pages/site/index', {
            header: header,
            user: header_user,
            outstandingProducts: outstandingProducts,
            newProducts: newProducts,
            discountProducts: discountProducts,
            formatFunction: formatFunction,
        })
    } catch (err) {
        console.error('Error in siteController.index:', err)
        res.status(500).send(`Server error: ${err.code || err.message}`)
    }
}

//[GET] /about-us
siteController.aboutUs = async (req, res) => {
    const [header_user, header, formatFunction] = await Promise.all([
        index.header_user(req),
        index.header(req),
        general.formatFunction(),
    ])

    res.status(200).render('./pages/site/about-us', {
        header: header,
        user: header_user,
        formatFunction: formatFunction,
    })
}

//[GET] /policies
siteController.policies = async (req, res) => {
    const [header_user, header, formatFunction] = await Promise.all([
        index.header_user(req),
        index.header(req),
        general.formatFunction(),
    ])

    res.status(200).render('./pages/site/policies', {
        header: header,
        user: header_user,
        formatFunction: formatFunction,
    })
}

//[GET] /privacy-policy
siteController.privacyPolicy = async (req, res) => {
    const [header_user, header, formatFunction] = await Promise.all([
        index.header_user(req),
        index.header(req),
        general.formatFunction(),
    ])

    res.status(200).render('./pages/site/privacy-policy', {
        header: header,
        user: header_user,
        formatFunction: formatFunction,
    })
}

// [GET] /error
siteController.error = async (req, res) => {
    res.status(200).render('./pages/site/404-error')
}

// [GET] /compare
siteController.compare = async (req, res) => {
    const [header_user, header, formatFunction] = await Promise.all([
        index.header_user(req),
        index.header(req),
        general.formatFunction(),
    ])

    res.status(200).render('./pages/site/compare', {
        header: header,
        user: header_user,
        formatFunction: formatFunction,
    })
}

// [GET] /category
siteController.category = async (req, res) => {
    let header_user = await index.header_user(req)
    let header = await index.header(req)
    let formatFunction = await general.formatFunction()

    res.status(200).render('./pages/site/category-mobile', {
        header: header,
        user: header_user,
        formatFunction: formatFunction,
    })
}

// [GET] /feature_development
siteController.development = async (req, res) => {
    res.status(503).render('./pages/site/feature_development')
}

module.exports = siteController
