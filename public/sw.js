// 서버가 보낸 공격·친구 요청 알림을 띄우고, 열린 게임에 갱신을 알려요.
self.addEventListener('push', event => {
  const data = event.data.json()
  const type = data.type === 'friend_request' ? 'friend_request' : 'attack'
  event.waitUntil(Promise.all([
    self.registration.showNotification(data.title, { body: data.body, icon: 'icon-192.png', data }),
    self.clients.matchAll({ type: 'window' }).then(open => open.forEach(client => client.postMessage({ type }))),
  ]))
})

// 알림을 누르면 열려 있는 게임으로 가고, 없으면 새로 열어요.
self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(open => (open[0] ? open[0].focus() : self.clients.openWindow(self.registration.scope))),
  )
})
