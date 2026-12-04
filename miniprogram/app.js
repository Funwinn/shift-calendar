const { createStore } = require('./core/store')

App({
  store: createStore(wx),
  onLaunch() {
    this.store.get()
  }
})
