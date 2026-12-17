import type { SymbolViewProps } from 'expo-symbols';

export type SymbolName = SymbolViewProps['name'];

export const symbols = {
  calendar: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  star: { ios: 'star.fill', android: 'star', web: 'star' },
  person: { ios: 'person.fill', android: 'person', web: 'person' },
  group: { ios: 'person.2.fill', android: 'group', web: 'group' },
  check: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  circle: { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  tag: { ios: 'tag.fill', android: 'sell', web: 'sell' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  copy: { ios: 'doc.on.doc', android: 'content_copy', web: 'content_copy' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  pin: { ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' },
  clock: { ios: 'clock', android: 'schedule', web: 'schedule' },
  box: { ios: 'square', android: 'check_box_outline_blank', web: 'check_box_outline_blank' },
  boxChecked: { ios: 'checkmark.square.fill', android: 'check_box', web: 'check_box' },
  add: { ios: 'plus.circle.fill', android: 'add_circle', web: 'add_circle' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  wifiOff: { ios: 'wifi.slash', android: 'wifi_off', web: 'wifi_off' },
  car: { ios: 'car.fill', android: 'directions_car', web: 'directions_car' },
  list: { ios: 'list.bullet', android: 'list', web: 'list' },
  chevronDown: { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' },
  chevronUp: { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' },
} as const satisfies Record<string, SymbolName>;
