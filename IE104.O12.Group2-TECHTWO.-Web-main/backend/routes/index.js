// import router
const siteRouter = require('./siteRouter')
const adminRouter = require('./adminRouter')
const notificationRouter = require('./notificationRouter')
const accountRouter = require('./accountRouter')
const authRouter = require('./authRouter')
const orderRouter = require('./orderRouter')
const searchRouter = require('./searchRouter')
const generalRouter = require('./generalRouter')
const chatbotRouter = require('./chatbotRouter')
const apiRouter = require('./apiRouter')

function route(app) {

  app.use('/api', apiRouter)
  app.use('/admin', adminRouter)
  app.use('/product', searchRouter)
  app.use('/san-pham', searchRouter)
  app.use('/search', searchRouter)
  app.use('/order', orderRouter)
  app.use('/auth', authRouter)
  app.use('/notification', notificationRouter)
  app.use('/account', accountRouter)
  app.use('/general', generalRouter)
  app.use('/chatbot', chatbotRouter)
  app.use('/', siteRouter)
  app.use((req, res) => {
    res.status(404).redirect('/error');
  });
}

module.exports = route