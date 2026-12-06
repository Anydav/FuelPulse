import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  useAnimatedValue,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { FadeInUp, PulseDot, ScalePressable } from '@/components/motion';
import { Button, Toggle } from '@/components/ui';
import { Colors, Fonts, Radius, TabBarSpace } from '@/constants/theme';
import { isLocalId } from '@/lib/pairing';
import { useCurrentUser } from '@/state/session';
import { useHomeData } from '@/state/use-generator';

// Home shows the live data from the database. It has three looks:
// normal, service mode on, and no connection (the unit stopped sending).

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const GREY = '#8A8A82';

function clock(date: Date) {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function duration(minutes: number) {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

function ago(ms: number) {
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  return `${Math.floor(mins / 60)} h ago`;
}

// The big percentage counts up from 0 when Home opens.
function CountUp({ to, style, suffixStyle }: { to: number; style: StyleProp<TextStyle>; suffixStyle: StyleProp<TextStyle> }) {
  const value = useAnimatedValue(0);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = value.addListener(({ value: v }) => setShown(Math.round(v)));
    Animated.timing(value, { toValue: to, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => value.removeListener(id);
  }, [to, value]);
  return (
    <Text style={style} accessibilityLabel={`${to} percent`}>
      {shown}
      <Text style={suffixStyle}>%</Text>
    </Text>
  );
}

// The 10 gauge segments light up one after another, left to right.
function Gauge({ filled, color, label }: { filled: number; color: string; label: string }) {
  const progress = useAnimatedValue(0);
  useEffect(() => {
    Animated.timing(progress, { toValue: filled, duration: 900, delay: 200, useNativeDriver: true }).start();
  }, [filled, progress]);
  return (
    <View style={styles.gauge} accessible accessibilityLabel={label}>
      {Array.from({ length: 10 }, (_, i) => (
        <View key={i} style={[styles.segment, { backgroundColor: Colors.gaugeOff }]}>
          {i < filled && (
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  borderRadius: 7,
                  backgroundColor: color,
                  opacity: progress.interpolate({ inputRange: [i, i + 1], outputRange: [0, 1], extrapolate: 'clamp' }),
                  transform: [
                    {
                      scaleY: progress.interpolate({ inputRange: [i, i + 1], outputRange: [0.4, 1], extrapolate: 'clamp' }),
                    },
                  ],
                },
              ]}
            />
          )}
        </View>
      ))}
    </View>
  );
}

export default function HomeScreen() {
  const d = useHomeData();
  const user = useCurrentUser();
  const [saveError, setSaveError] = useState<string | null>(null);

  if (d.status === 'loading') {
    return (
      <SafeAreaView style={[styles.screen, styles.center]}>
        <ActivityIndicator color={Colors.ink} />
      </SafeAreaView>
    );
  }

  if (d.status === 'error' || d.status === 'empty' || !d.gen) {
    const empty = d.status === 'empty';
    return (
      <SafeAreaView style={[styles.screen, styles.center]}>
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>{empty ? 'Add your first generator' : "Couldn't load your data"}</Text>
          <Text style={styles.noticeBody}>
            {empty
              ? 'Scan the code on your house unit to start tracking fuel.'
              : 'Check your internet connection and try again.'}
          </Text>
          <Button title={empty ? 'Scan the unit code' : 'Try again'} onPress={() => (empty ? router.push('/scan') : d.reload())} />
        </View>
      </SafeAreaView>
    );
  }

  const { gen, latest, offline, serviceOn: serviceMode } = d;
  const percent = latest?.percent ?? null;
  const hasLevel = percent !== null;
  const filled = hasLevel ? Math.round(percent / 10) : 0;
  const levelColor = offline ? GREY : Colors.lime;
  const firstName = user?.fullName.split(' ')[0] ?? '';

  const lastSeen = gen.last_seen ? new Date(gen.last_seen).getTime() : null;
  const silentMs = lastSeen ? d.now - lastSeen : 0;
  const readingAt = latest ? new Date(latest.created_at).getTime() : lastSeen;
  const running = !!latest?.running;

  const timeLeftMinutes =
    d.litresPerHour && latest?.litres != null ? (latest.litres / d.litresPerHour) * 60 : null;

  const toggleService = async () => {
    setSaveError(null);
    const err = await d.setService(!serviceMode);
    if (err) setSaveError("Couldn't change service mode. Check your connection.");
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            {!serviceMode && !offline && !!firstName && (
              <Text style={styles.greeting}>
                {greeting()}, {firstName}
              </Text>
            )}
            <Pressable
              style={styles.genPicker}
              onPress={() => router.push('/generators')}
              accessibilityRole="button"
              accessibilityLabel={`Generator: ${gen.name}. Change generator`}>
              <Text style={styles.genName}>{gen.name}</Text>
              <Icon name="chevronDown" size={22} strokeWidth={2.6} />
            </Pressable>
          </View>
          <ScalePressable
            style={styles.bell}
            scaleTo={0.88}
            onPress={() => router.replace('/alerts')}
            accessibilityRole="button"
            accessibilityLabel={serviceMode ? 'Alerts, paused' : `Alerts, ${d.unseen} unseen`}>
            <Icon name={serviceMode ? 'bellOff' : 'bell'} size={22} color={Colors.white} />
            {!serviceMode && d.unseen > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{d.unseen > 9 ? '9+' : d.unseen}</Text>
              </View>
            )}
          </ScalePressable>
        </View>

        <View style={styles.body}>
          {/* Banners */}
          {serviceMode && d.serviceEnds && (
            <View style={styles.serviceBanner}>
              <Icon name="wrench" size={22} strokeWidth={2.2} />
              <View style={{ flex: 1 }}>
                <Text style={styles.bannerTitle}>Service mode on</Text>
                <Text style={styles.bannerSub}>Alerts paused until {clock(d.serviceEnds)}</Text>
              </View>
              <Pressable style={styles.endNow} onPress={toggleService} accessibilityRole="button">
                <Text style={styles.endNowText}>End now</Text>
              </Pressable>
            </View>
          )}
          {offline && (
            <View style={styles.offlineBanner}>
              <View style={[styles.iconTile, { backgroundColor: Colors.red }]}>
                <Icon name="wifiOff" size={22} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.bannerTitle}>
                  {gen.local_mode ? 'Not connected to the unit' : `No update for ${duration(silentMs / 60000)}`}
                </Text>
                <Text style={[styles.bannerSub, { color: Colors.muted }]}>
                  {gen.local_mode
                    ? "Join the unit's Wi-Fi on this phone to read it."
                    : 'Check the house unit is switched on and has signal.'}
                </Text>
              </View>
            </View>
          )}
          {saveError && <Text style={styles.errorText}>{saveError}</Text>}
          {d.localAlert && !serviceMode && (
            <View style={styles.lossBanner}>
              <View style={[styles.iconTile, { backgroundColor: Colors.ink }]}>
                <Icon name="bell" size={22} color={Colors.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.bannerTitle}>Possible fuel loss</Text>
                <Text style={styles.bannerSub}>
                  About {d.localAlert.litres.toFixed(1)} L dropped while the generator was off.
                </Text>
              </View>
              <Pressable style={styles.endNow} onPress={d.dismissAlert} accessibilityRole="button">
                <Text style={styles.endNowText}>Dismiss</Text>
              </Pressable>
            </View>
          )}
          {isLocalId(gen.id) && (
            <Text style={styles.pendingText}>
              Paired on this phone. It links to your account when you have internet.
            </Text>
          )}
          {d.pending > 0 && (
            <Text style={styles.pendingText}>
              {d.pending} reading{d.pending === 1 ? '' : 's'} saved on this phone. They upload when you have internet.
            </Text>
          )}

          {/* Hero card: fuel level */}
          <FadeInUp>
            <View style={styles.hero}>
              <View style={styles.rowBetween}>
                {offline ? (
                  <View style={[styles.statusPill, styles.statusPillGrey]}>
                    <Text style={[styles.statusText, { color: Colors.white }]}>Last known reading</Text>
                  </View>
                ) : !latest ? (
                  <View style={[styles.statusPill, styles.statusPillGrey]}>
                    <Text style={[styles.statusText, { color: Colors.white }]}>Waiting for the unit</Text>
                  </View>
                ) : serviceMode || !running ? (
                  <View style={[styles.statusPill, styles.statusPillGrey]}>
                    <View style={[styles.statusDot, { backgroundColor: Colors.mutedOnDark }]} />
                    <Text style={[styles.statusText, { color: Colors.white }]}>Gen off</Text>
                  </View>
                ) : (
                  <View style={styles.statusPill}>
                    <PulseDot style={styles.statusDot} />
                    <Text style={styles.statusText}>Gen running</Text>
                  </View>
                )}
                <Text style={styles.dim}>
                  {readingAt ? (offline ? `Last at ${clock(new Date(readingAt))}` : `Updated ${ago(d.now - readingAt)}`) : ''}
                </Text>
              </View>

              {hasLevel ? (
                <View style={styles.levelRow}>
                  <CountUp to={Math.round(percent)} style={[styles.percent, { color: levelColor }]} suffixStyle={styles.percentSign} />
                  <View style={styles.litresBlock}>
                    <Text style={[styles.litres, offline && { color: '#CFCFC6' }]}>{Number(latest?.litres ?? 0).toFixed(1)} L</Text>
                    <Text style={styles.dim}>of {gen.tank_litres} L tank</Text>
                  </View>
                </View>
              ) : (
                <View style={{ gap: 6 }}>
                  <Text style={[styles.percent, { color: GREY }]}>—</Text>
                  <Text style={styles.timeLeftTitle}>{d.calibrated ? 'Waiting for the first reading' : 'Calibration needed'}</Text>
                  <Text style={styles.dim}>
                    {d.calibrated
                      ? 'Make sure the house unit is on and connected to Wi-Fi.'
                      : 'Teach the app your tank so it can show litres and percent.'}
                  </Text>
                </View>
              )}

              <Gauge
                filled={filled}
                color={levelColor}
                label={hasLevel ? `${offline ? 'Last known fuel level' : 'Fuel gauge'}, ${Math.round(percent)} percent` : 'Fuel gauge, no reading yet'}
              />

              {!hasLevel && !d.calibrated && (
                <Button title="Calibrate the tank" variant="lime" height={52} onPress={() => router.push('/calibrate')} />
              )}

              {hasLevel && !offline && (
                <View style={styles.timeLeft}>
                  <Icon name="clock" size={24} color={Colors.lime} strokeWidth={2.2} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.timeLeftTitle}>
                      {serviceMode
                        ? 'Still tracking fuel'
                        : timeLeftMinutes !== null
                          ? `About ${duration(timeLeftMinutes)} left`
                          : 'Learning your usage'}
                    </Text>
                    <Text style={styles.dim}>
                      {serviceMode
                        ? 'Changes are logged, just not alerted'
                        : d.litresPerHour
                          ? `at this gen's usual ${d.litresPerHour.toFixed(1)} L per hour`
                          : 'Shown after the generator has run for a while'}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </FadeInUp>

          {/* Today's stats */}
          {!offline && (
            <FadeInUp delay={120} style={styles.statsRow}>
              <View style={[styles.statCard, { backgroundColor: Colors.orange }]}>
                <Text style={styles.statLabel}>Used today</Text>
                <Text style={styles.statValue}>{d.usedToday.toFixed(1)} L</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: Colors.blue }]}>
                <Text style={styles.statLabel}>Ran today</Text>
                <Text style={styles.statValue}>{duration(d.ranMinutes)}</Text>
              </View>
            </FadeInUp>
          )}

          {/* Unit status */}
          {!serviceMode && (
            <FadeInUp delay={220} style={styles.devices}>
              <View style={styles.deviceCol}>
                <Text style={styles.deviceLabel}>Unit</Text>
                <View style={styles.deviceStatus}>
                  <View style={[styles.dot, { backgroundColor: d.linked ? Colors.green : !gen.last_seen ? GREY : offline ? '#E5272D' : Colors.green }]} />
                  <Text style={[styles.deviceValue, offline && { color: '#C81E1E' }]}>
                    {d.linked ? 'Connected' : !gen.last_seen ? 'Not heard yet' : offline ? (gen.local_mode ? 'Not connected' : 'Offline') : 'Online'}
                  </Text>
                </View>
              </View>
              <View style={styles.deviceCol}>
                <Text style={styles.deviceLabel}>Unit code</Text>
                <Text style={styles.deviceValue}>{gen.unit_code ?? '—'}</Text>
              </View>
            </FadeInUp>
          )}

          {/* Offline: quick checks */}
          {offline && (
            <FadeInUp delay={220} style={styles.checks}>
              <Text style={styles.bannerTitle}>Quick checks</Text>
              {[
                "Is the house unit switched on?",
                gen.local_mode
                  ? "Is this phone on the unit's Wi-Fi? Turn mobile data off while you read it."
                  : 'Is your Wi-Fi working and in range of the unit?',
                "Readings saved on the phone upload once you have internet.",
              ].map((text, i) => (
                <View key={text} style={styles.checkRow}>
                  <View style={styles.checkNum}>
                    <Text style={styles.checkNumText}>{i + 1}</Text>
                  </View>
                  <Text style={styles.checkText}>{text}</Text>
                </View>
              ))}
            </FadeInUp>
          )}

          {/* Service mode */}
          {!offline && (
            <FadeInUp delay={320}>
              <ScalePressable
                style={styles.service}
                scaleTo={0.97}
                onPress={toggleService}
                accessibilityRole="switch"
                accessibilityState={{ checked: serviceMode }}
                accessibilityLabel="Service mode. Pause alerts while the gen is away for repair">
                <View style={styles.serviceIcon}>
                  <Icon name="wrench" size={22} color={Colors.purple} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.serviceTitle}>Service mode</Text>
                  <Text style={styles.serviceSub}>
                    {serviceMode && d.serviceEnds
                      ? `On · ends automatically at ${clock(d.serviceEnds)}`
                      : 'Gen going for repair? Pause alerts for 24 hours'}
                  </Text>
                </View>
                <Toggle on={serviceMode} />
              </ScalePressable>
            </FadeInUp>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  notice: { paddingHorizontal: 28, gap: 12, alignSelf: 'stretch' },
  noticeTitle: { fontFamily: Fonts.display, fontSize: 30, lineHeight: 32, color: Colors.ink },
  noticeBody: { fontFamily: Fonts.body, fontSize: 16, color: Colors.muted, marginBottom: 8 },
  lossBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.orange,
    borderRadius: 22,
    paddingVertical: 12,
    paddingLeft: 14,
    paddingRight: 12,
  },
  pendingText: { fontFamily: Fonts.body, fontSize: 13, color: Colors.muted },
  errorText: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.red },
  screen: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingBottom: TabBarSpace },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  greeting: { fontFamily: Fonts.body, fontSize: 14, color: Colors.muted },
  genPicker: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 40 },
  genName: { fontFamily: Fonts.display, fontSize: 26, color: Colors.ink },
  bell: { width: 52, height: 52, borderRadius: 26, backgroundColor: Colors.ink, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.red,
    borderWidth: 3,
    borderColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontFamily: Fonts.bodyBold, fontSize: 11, color: Colors.ink },

  body: { paddingHorizontal: 16, gap: 12 },

  serviceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.purple,
    borderRadius: 22,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 12,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.white,
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  iconTile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  bannerTitle: { fontFamily: Fonts.bodyBold, fontSize: 15, color: Colors.ink },
  bannerSub: { fontFamily: Fonts.body, fontSize: 13, color: Colors.ink },
  endNow: { height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: Colors.ink, justifyContent: 'center' },
  endNowText: { fontFamily: Fonts.bodyBold, fontSize: 14, color: Colors.white },

  hero: { backgroundColor: Colors.ink, borderRadius: Radius.hero, padding: 22, gap: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.lime,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  statusPillGrey: { backgroundColor: '#3A3A36' },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.ink },
  statusText: { fontFamily: Fonts.bodyBold, fontSize: 13, color: Colors.ink },
  dim: { fontFamily: Fonts.body, fontSize: 13, color: Colors.mutedOnDark },
  levelRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  percent: { fontFamily: Fonts.display, fontSize: 112, lineHeight: 104, letterSpacing: -4 },
  percentSign: { fontSize: 44, letterSpacing: 0 },
  litresBlock: { alignItems: 'flex-end', paddingBottom: 8 },
  litres: { fontFamily: Fonts.displayBold, fontSize: 26, color: Colors.white },
  gauge: { flexDirection: 'row', gap: 5 },
  segment: { flex: 1, height: 30, borderRadius: 7 },
  timeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.panelDark,
    borderRadius: Radius.inner,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  timeLeftTitle: { fontFamily: Fonts.displayBold, fontSize: 20, color: Colors.white },

  statsRow: { flexDirection: 'row', gap: 12 },
  statCard: { flex: 1, borderRadius: Radius.card, padding: 16, gap: 6 },
  statLabel: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.ink },
  statValue: { fontFamily: Fonts.display, fontSize: 32, lineHeight: 34, color: Colors.ink },

  devices: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: Colors.white,
    borderRadius: Radius.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  deviceCol: { flex: 1, gap: 2 },
  deviceLabel: { fontFamily: Fonts.body, fontSize: 13, color: Colors.muted },
  deviceStatus: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  deviceValue: { fontFamily: Fonts.bodyBold, fontSize: 15, color: Colors.ink },

  checks: { backgroundColor: Colors.white, borderRadius: Radius.card, padding: 16, gap: 10 },
  checkRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  checkNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.lime, alignItems: 'center', justifyContent: 'center' },
  checkNumText: { fontFamily: Fonts.bodyBold, fontSize: 13, color: Colors.ink },
  checkText: { flex: 1, fontFamily: Fonts.body, fontSize: 14, color: Colors.ink, lineHeight: 20 },

  service: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.purple,
    borderRadius: Radius.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  serviceIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: Colors.ink, alignItems: 'center', justifyContent: 'center' },
  serviceTitle: { fontFamily: Fonts.bodyBold, fontSize: 16, color: Colors.ink },
  serviceSub: { fontFamily: Fonts.body, fontSize: 13, color: Colors.ink },
});
