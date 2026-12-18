import {test, expect, type Page} from '@playwright/test';

const rooms = [
  {roomId: 'a', roomName: 'Переговорка А', floor: 3, capacity: 6},
  {roomId: 'b', roomName: 'Переговорка Б', floor: 5, capacity: 10},
  {roomId: 'c', roomName: 'Зал 402', floor: 4, capacity: 8},
  {roomId: 'd', roomName: 'Малая гостиная', floor: 2, capacity: 4},
];
const day = '2030-04-15';
const payload = {roomId: 'a', startTime: day+'T10:00:00', endTime: day+'T11:30:00'};
const booked = {...rooms[0], ...payload, id:'event1', userId:'u1', status:'CONFIRMED'};

async function setup(page: Page, mode: 'conflict' | 'ok' | 'existing' | 'holiday') {
  const user = {id:'u1', email:'member@example.invalid', roles:['ROLE_USER']};
  const token = 'e30.' + Buffer.from(JSON.stringify({sub:user.email, roles:user.roles, exp:2100000000})).toString('base64url') + '.test';
  await page.clock.setFixedTime(new Date(day+'T08:00:00'));
  await page.addInitScript(value => window.localStorage.setItem('authToken',value), token);
  const writes: object[] = [];
  let saved = mode === 'existing';
  await page.route('**/api/v1/**', async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname.split('/api/v1/')[1];
    if (path === 'auth/me') return route.fulfill({json:user});
    if (path === 'my-bookings') return route.fulfill({json:saved ? [booked] : []});
    if (path === 'holidays') return route.fulfill({json:mode === 'holiday' ? [{date:day}] : []});
    if (path === 'rooms/a') return route.fulfill({json:{id:'a',name:rooms[0].roomName,floor:3,capacity:6}});
    if (path === 'schedule') {
      const timeSlots = ['10:00','10:30','11:00','11:30','12:00','12:30'].map((time,i) => ({
        time:time+':00', rooms:rooms.map((room,index) => ({...room,
          isAvailable:[i>=3 || (!writes.length && !saved),i>=1,i%2===0,true][index]})),
      }));
      return route.fulfill({json:{timeSlots}});
    }
    if (path === 'bookings' && req.method() === 'POST') {
      writes.push(req.postDataJSON());
      if (mode === 'conflict') return route.fulfill({status:409,json:{message:'Conflict'}});
      saved = true;
      return route.fulfill({json:booked,status:201});
    }
    if (path === 'bookings/event1' && req.method() === 'DELETE') {
      writes.push({deleted:'event1'});
      saved = false;
      return route.fulfill({status:204});
    }
    return route.fulfill({status:404,json:{}});
  });
  await page.goto(mode==='existing'?'/my-bookings':'/schedule');
  return writes;
}
const cards = '[role="button"][data-room-id]';
async function choose(page:Page) {
  await expect(page.locator(cards)).toHaveCount(4);
  await page.getByRole('button',{name:'Подобрать время'}).click();
  await page.getByLabel('Мест',{exact:true}).fill('6');
  await page.locator('#meeting-form select').nth(0).selectOption('10:00');
  await page.locator('#meeting-form select').nth(1).selectOption('90');
  await page.getByRole('button',{name:'Подобрать',exact:true}).click();
  await expect(page.locator(cards)).toHaveCount(2);
  await expect(page.locator(cards).first()).toContainText('10:00 – 11:30');
  await page.locator(cards).first().click();
  await expect(page.locator('.rf-modal')).toContainText('10:00 — 11:30');
}
test('original cards preselect a mobile range and only the booking button submits',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const writes = await setup(page,'ok');
  await choose(page);
  expect(writes).toHaveLength(0);
  await expect(page.getByRole('button',{name:'Забронировать',exact:true})).toBeInViewport({ratio:0.98});
  await page.getByRole('button',{name:'Забронировать',exact:true}).click();
  await expect(page.getByText('Бронирование создано.',{exact:true}).first()).toBeVisible();
  expect(writes).toEqual([payload]);
  await expect(page.getByRole('button',{name:'Забронировать',exact:true})).toBeDisabled();
});
test('a conflicting reservation clears the original timeline without resubmitting',async({page})=>{
  const writes = await setup(page,'conflict');
  await choose(page);
  const button = page.getByRole('button',{name:'Забронировать',exact:true});
  await button.click();
  await expect(page.getByText(/Интервал уже недоступен/).first()).toBeVisible();
  await expect(button).toBeDisabled();
  await expect(page.locator('.rf-modal')).not.toContainText('10:00 — 11:30');
  expect(writes).toEqual([payload]);
});
test('calendar export and backing out of cancellation leave the booking intact',async({page})=>{
  const writes = await setup(page,'existing');
  const download = page.waitForEvent('download');
  await page.getByRole('button',{name:'В календарь'}).click();
  expect((await download).suggestedFilename()).toBe('RoomFlow-'+day+'.ics');
  const cancel = page.getByRole('button',{name:'Отменить',exact:true});
  await cancel.click();
  await page.getByRole('button',{name:'Оставить'}).click();
  expect(writes).toHaveLength(0);
  await cancel.click();
  await page.getByRole('button',{name:'Да, отменить'}).click();
  await expect.poll(()=>writes.length).toBe(1);
  expect(writes).toEqual([{deleted:'event1'}]);
});
test('a holiday hides stale availability on the room grid', async({page})=>{
  const writes = await setup(page,'holiday');
  await expect(page.getByText(/Бронирование недоступно в праздничный день/)).toBeVisible();
  await expect(page.locator(cards)).toHaveCount(0);
  expect(writes).toHaveLength(0);
});

test('reset clears the selected cells on desktop and leaves the calendar accessible', async({page})=>{
  const writes = await setup(page,'ok');
  await choose(page);
  const pressed = page.locator('.rf-modal [data-slot-index][aria-pressed=true]');
  await expect(pressed).toHaveCount(3);
  await page.locator('.rf-modal').getByRole('button',{name:'Сбросить'}).click();
  await expect(pressed).toHaveCount(0);
  await page.locator('.rf-modal').getByRole('button',{name:'Назад'}).click();
  await expect(page.locator('.rf-modal')).toHaveCount(0);
  await page.getByRole('button',{name:'Сбросить',exact:true}).click();
  await expect(page.locator(cards)).toHaveCount(4);
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Выбрать дату в календаре'}).click();
  await expect(page.locator('.rf-day-picker')).toBeVisible();
  expect(writes).toHaveLength(0);
});
