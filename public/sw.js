// 공격 알림을 띄우는 서비스 워커예요. 서버가 보내는 내용: { title, body, attack_id }
self.addEventListener('push', event => {
  const data = event.data.json()
  event.waitUntil(Promise.all([
    self.registration.showNotification(data.title, { body: data.body, icon: 'icon-192.png', data }),
    // 열려 있는 게임은 종 알림 칸을 바로 다시 불러요(src/fortfolio/app.js).
    self.clients.matchAll({ type: 'window' }).then(open => open.forEach(client => client.postMessage({ type: 'attack' }))),
  ]))
})

// 알림을 누르면 열려 있는 게임으로 가고, 없으면 새로 열어요.
self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(open => (open[0] ? open[0].focus() : self.clients.openWindow(self.registration.scope))),
  )
})
