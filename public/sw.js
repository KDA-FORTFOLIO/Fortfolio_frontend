// 서버가 보낸 공격·친구 요청 알림을 띄우고, 열린 게임에 갱신을 알려요.
self.addEventListener('push', event => {
  const data = event.data.json()
  const type = data.duel_id ? 'duel' : data.type === 'friend_request' ? 'friend_request' : 'attack'
  event.waitUntil(Promise.all([
    self.registration.showNotification(data.title, { body: data.body, icon: 'icon-192.png', data }),
    self.clients.matchAll({ type: 'window' }).then(open => open.forEach(client => client.postMessage({ type }))),
  ]))
})

// 알림을 누르면 열려 있는 게임으로 가고, 없으면 새로 열어요. 대전 요청 알림은 친구 창의 요청함을 열어요.
self.addEventListener('notificationclick', event => {
  event.notification.close()
  const duel = Boolean(event.notification.data?.duel_id)
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(open => {
      if (!open[0]) return self.clients.openWindow(self.registration.scope + (duel ? '?open=requests' : ''))
      if (duel) open[0].postMessage({ type: 'open_requests' })
      return open[0].focus()
    }),
  )
})
