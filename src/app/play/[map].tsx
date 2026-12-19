import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Animated, Easing, PanResponder, Platform, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OceanBackdrop } from '../../components/Backdrops';
import { Celebration, type CelebrationKind } from '../../components/Celebration';
import { FocusIcon, GameTopBar, LegendLine, Pulse, RoundResults, StarsRow, StatPill } from '../../components/GameUI';
import { CompassRose, FlameIcon } from '../../components/icons';
import { Looping } from '../../components/Looping';
import { MapCanvas, type Attempt } from '../../components/MapCanvas';
import { RegionHighlight } from '../../components/RegionHighlight';
import { RegionShape, fitScale } from '../../components/RegionShape';
import { Button, Card, Label, Pill } from '../../components/ui';
import { getView, useMap, type MapDefinition, type Region } from '../../data/maps';
import { buildQuestions, cheer, cheerVoice, measurePlacement, placementTip, pointsFor, tipVoice, whereVoice, type DiagramMode, type Placement } from '../../lib/game';
import { saveBest } from '../../lib/progress';
import { GPU_LAYER, LIFT_SHADOW, SPRING, haptic, makeLean, tiltDeg } from '../../lib/feel';
import { playSfx, say } from '../../lib/sound';
import { colors, fonts, rate, useLayoutMode } from '../../theme';

type Answer = {
  region: Region;
  placement: Placement | null; // null = skipped
  points: number;
  bonus: number;
  message: string;
  tip: string;
};

/** Screen pixels of jitter forgiven when scoring a drop. */
const SLACK_PX = 6;
const NATIVE = Platform.OS !== 'web';

function buzz(kind: 'perfect' | 'great') {
  if (Platform.OS === 'web') return;
  if (kind === 'perfect') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Loads the map (the world map is a separate download) and then starts the game. */
export default function Play() {
  const params = useLocalSearchParams<{ map: string }>();
  const map = useMap(params.map);
  if (!map) return <MapLoading />;
  return <PlayGame map={map} />;
}

function MapLoading() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ fontFamily: fonts.bodyBold, color: colors.inkSoft, fontSize: 15 }}>Unrolling the map…</Text>
      </View>
    </SafeAreaView>
  );
}

function PlayGame({ map }: { map: MapDefinition }) {
  const params = useLocalSearchParams<{ map: string; mode?: string; group?: string; count?: string }>();
  const mode: DiagramMode = params.mode === 'inline' && map.supportsInline ? 'inline' : 'outline';
  const group = params.group || undefined;
  const count = Number(params.count ?? 10) || 0;
  const { mode: layout, s } = useLayoutMode();
  const board = layout === 'board';

  // ---- game state ---------------------------------------------------------
  const [round, setRound] = useState(0);
  const questions = useMemo(
    () => buildQuestions(map, { mapId: map.id, mode, group, count }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [map.id, mode, group, count, round],
  );
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [dragging, setDragging] = useState(false);
  const [streak, setStreak] = useState(0);
  const [party, setParty] = useState<{ kind: CelebrationKind; origin: { x: number; y: number }; caption: string; n: number } | null>(null);
  const [newBest, setNewBest] = useState(false);

  const current: Region | undefined = questions[index];
  const finished = index >= questions.length;
  const answer = answers.length > index ? answers[index] : undefined;
  const reviewing = !!answer;
  // After a drop that wasn't perfect (or a skip) the student must drag the shape into its real
  // spot before moving on. It earns no points; it's there so the right place sticks in memory.
  const [fixed, setFixed] = useState(false);
  const needsFix = reviewing && !fixed && (!answer?.placement || answer.placement.accuracy < 100);

  const scores = useMemo(() => {
    const out: Record<string, number> = {};
    for (const a of answers) out[a.region.id] = a.placement?.accuracy ?? 0;
    return out;
  }, [answers]);
  const average = answers.length ? Math.round(answers.reduce((n, a) => n + (a.placement?.accuracy ?? 0), 0) / answers.length) : null;
  const stars = answers.reduce((n, a) => n + rate(a.placement?.accuracy ?? 0).stars, 0);
  const points = answers.reduce((n, a) => n + a.points, 0);

  const restart = () => {
    setRound((r) => r + 1);
    setIndex(0);
    setAnswers([]);
    setAttempt(null);
    setFixed(false);
    setStreak(0);
    setParty(null);
    setNewBest(false);
  };

  const next = () => {
    playSfx('tap');
    setAttempt(null);
    setFixed(false);
    setParty(null);
    setIndex((i) => i + 1);
  };

  useEffect(() => {
    if (current) say(map.id === 'india' ? `state.ask.${current.id}` : 'drag.country', index === 0 && 'drag.drop');
  }, [current, index, map.id]);

  // Save the best score once a round finishes, and celebrate a strong round.
  useEffect(() => {
    if (!finished || !answers.length || average === null) return;
    saveBest(map.id, mode, group, average).then(setNewBest);
    playSfx('complete');
    if (average >= 70) {
      setParty({ kind: average >= 90 ? 'perfect' : 'great', origin: { x: rootSize.current.w / 2, y: rootSize.current.h / 2 }, caption: 'Round complete!', n: Date.now() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  // Celebrations clear themselves so the result on the map stays readable.
  useEffect(() => {
    if (!party) return;
    const t = setTimeout(() => setParty(null), party.kind === 'perfect' ? 3000 : party.kind === 'great' ? 1900 : 1400);
    return () => clearTimeout(t);
  }, [party]);

  // ---- geometry: where the map sits on screen -----------------------------
  const [mapBox, setMapBox] = useState({ w: 0, h: 0 });
  const rootSize = useRef({ w: 0, h: 0 });
  const [overlay, setOverlay] = useState({ w: 0, h: 0 });
  const view = useMemo(() => getView(map, group), [map, group]);
  const scale = mapBox.w > 0 ? Math.min(mapBox.w / view.w, mapBox.h / view.h) : 0;

  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const mapRef = useRef<ComponentRef<typeof View>>(null);
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const origin = useRef({ root: { x: 0, y: 0 }, svg: { x: 0, y: 0 }, card: { x: 0, y: 0 } });

  const measure = useCallback(() => {
    rootRef.current?.measureInWindow((x, y) => (origin.current.root = { x, y }));
    mapRef.current?.measureInWindow((x, y, w, h) => {
      const sc = Math.min(w / view.w, h / view.h);
      origin.current.svg = { x: x + (w - view.w * sc) / 2, y: y + (h - view.h * sc) / 2 };
    });
    cardRef.current?.measureInWindow((x, y, w, h) => (origin.current.card = { x: x + w / 2, y: y + h / 2 }));
  }, [view]);

  const onMapLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setMapBox({ w: width, h: height });
    requestAnimationFrame(measure);
  };

  /** Root-relative screen position of a point given in map units. */
  const toRoot = (mx: number, my: number) => {
    const { svg, root } = origin.current;
    return { x: svg.x - root.x + (mx - view.x) * scale, y: svg.y - root.y + (my - view.y) * scale };
  };

  // ---- drag & drop ----------------------------------------------------------
  const live = useRef({ locked: false });
  live.current.locked = (reviewing && !needsFix) || finished || !current;

  // iOS-style drag: the piece lifts the moment it is touched, glides from the tray to under the
  // finger while shrinking/growing to the map's size, follows the finger 1:1 (no React renders
  // while moving), leans into fast moves, then glides into place or settles where it was dropped.
  const pan = useRef(new Animated.ValueXY()).current; // finger position (root coordinates)
  const grab = useRef(new Animated.ValueXY()).current; // eases the piece from the tray to the finger
  const size = useRef(new Animated.Value(1)).current; // piece scale relative to the map
  const tilt = useRef(new Animated.Value(0)).current; // degrees
  const show = useRef(new Animated.Value(0)).current; // floating piece opacity
  const lean = useMemo(() => makeLean(tilt), [tilt]);
  // On touch devices lift the piece above the finger so it stays visible.
  const lift = Platform.OS === 'web' ? 0 : 56;
  const cardBox = board ? s(190) : 96;
  const pieceScale = current ? fitScale(current, cardBox) : 1;
  // the tray shows the piece bigger or smaller than on the map; start the lift from that size
  const trayRatio = scale > 0 ? Math.max(0.55, Math.min(2.2, pieceScale / scale)) : 1;
  const geo = useRef({ trayRatio, lift });
  geo.current = { trayRatio, lift };

  const fadeOut = () => Animated.timing(show, { toValue: 0, duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();

  /** Fly the piece back into the tray (dropped off the map, or just tapped). */
  const returnPiece = (sound = true) => {
    const { card, root } = origin.current;
    lean.reset();
    Animated.parallel([
      Animated.spring(pan, { toValue: { x: card.x - root.x, y: card.y - root.y + lift }, ...SPRING.home }),
      Animated.spring(grab, { toValue: { x: 0, y: 0 }, ...SPRING.home }),
      Animated.spring(size, { toValue: trayRatio, ...SPRING.home }),
      Animated.spring(tilt, { toValue: 0, ...SPRING.settle }),
    ]).start(({ finished }) => {
      if (!finished) return; // picked up again mid-flight
      show.setValue(0);
      setDragging(false);
    });
    if (sound) playSfx('drop');
  };

  /** Glide the piece into the region's real position, then hand over to the map. */
  const snapTo = (r: Region) => {
    const at = toRoot(r.cx, r.cy);
    lean.reset();
    haptic.snap();
    Animated.parallel([
      Animated.spring(pan, { toValue: { x: at.x, y: at.y + lift }, ...SPRING.snap }),
      Animated.spring(grab, { toValue: { x: 0, y: 0 }, ...SPRING.snap }),
      Animated.spring(size, { toValue: 1, ...SPRING.snap }),
      Animated.spring(tilt, { toValue: 0, ...SPRING.settle }),
    ]).start(({ finished }) => finished && fadeOut());
  };

  /** Set the piece down where it was dropped (a miss), then hand over to the map. */
  const settle = () => {
    lean.reset();
    Animated.parallel([
      Animated.spring(size, { toValue: 1, ...SPRING.settle }),
      Animated.spring(tilt, { toValue: 0, ...SPRING.settle }),
    ]).start(({ finished }) => finished && fadeOut());
  };
  const returnRef = useRef(returnPiece);
  returnRef.current = returnPiece;

  const record = (region: Region, placement: Placement | null, dx: number, dy: number) => {
    const acc = placement?.accuracy ?? 0;
    const tier = rate(acc).tier;
    const nextStreak = acc >= 80 ? streak + 1 : 0;
    const pts = placement ? pointsFor(acc, nextStreak) : { total: 0, bonus: 0 };
    const message = placement ? cheer(tier) : 'Skipped — study the green outline and remember it!';
    setStreak(nextStreak);
    setAttempt({ id: region.id, dx, dy });
    setAnswers((a) => [
      ...a,
      {
        region,
        placement,
        points: pts.total,
        bonus: pts.bonus,
        message,
        tip: placement && acc < 80 ? placementTip(map, region, dx, dy) : '',
      },
    ]);
    say(
      placement ? cheerVoice(tier, message) : 'drag.skipped',
      pts.bonus > 0 && 'streak',
      ...(placement && acc < 80 ? tipVoice(map, region, dx, dy) : []),
      // how to fix a drop is explained once a round
      acc < 100 && answers.every((a) => a.placement?.accuracy === 100) && 'drag.fix',
    );
    playSfx(!placement ? 'tap' : tier === 'perfect' ? 'perfect' : tier === 'great' ? 'great' : tier === 'good' ? 'correct' : 'wrong');
    if (placement && (tier === 'perfect' || tier === 'great' || tier === 'good')) {
      const at = toRoot(region.cx, region.cy);
      setParty({ kind: tier, origin: at, caption: tier === 'perfect' ? message : '', n: Date.now() });
      if (tier !== 'good') buzz(tier);
    }
  };

  const handleDrop = useRef<(x: number, y: number) => void>(() => {});
  handleDrop.current = (pageX, pageY) => {
    if (!current || (reviewing && !needsFix)) return;
    const { svg } = origin.current;
    const mx = view.x + (pageX - svg.x) / scale;
    const my = view.y + (pageY - lift - svg.y) / scale;
    const insideMap = mx >= view.x && my >= view.y && mx <= view.x + view.w && my <= view.y + view.h;
    if (!insideMap) {
      returnPiece(); // dropped off the map: no attempt, try again
      return;
    }
    const dx = mx - current.cx;
    const dy = my - current.cy;
    if (needsFix) {
      // practice drop: generous check, no points either way
      const ok = measurePlacement(current, dx, dy, (SLACK_PX * 2) / scale).accuracy >= 50;
      if (!ok) {
        playSfx('wrong');
        returnPiece(false);
        return;
      }
      snapTo(current);
      setDragging(false);
      setFixed(true);
      setAttempt(null);
      say('drag.fixed', !answer?.tip && whereVoice(map, current));
      playSfx('snap');
      setParty({ kind: 'sparkle', origin: toRoot(current.cx, current.cy), caption: '', n: Date.now() });
      return;
    }
    const placement = measurePlacement(current, dx, dy, SLACK_PX / scale);
    // close drops glide into the exact spot (satisfying); misses stay where they landed so the
    // student can compare "your drop" with the real place
    if (placement.accuracy >= 80) snapTo(current);
    else settle();
    setDragging(false);
    record(current, placement, dx, dy);
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !live.current.locked,
        onMoveShouldSetPanResponder: () => !live.current.locked,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (_e, g) => {
          measure();
          const { root, card } = origin.current;
          const { trayRatio: r, lift: up } = geo.current;
          [pan, grab, size, tilt, show].forEach((v) => v.stopAnimation());
          lean.reset();
          pan.setValue({ x: g.x0 - root.x, y: g.y0 - root.y });
          // start exactly over the tray piece, at the tray's size…
          grab.setValue({ x: card.x - g.x0, y: card.y - g.y0 + up });
          size.setValue(r);
          tilt.setValue(0);
          show.setValue(1);
          // …then lift it and bring it under the finger
          Animated.parallel([
            Animated.spring(grab, { toValue: { x: 0, y: 0 }, ...SPRING.follow }),
            Animated.spring(size, { toValue: 1.06, ...SPRING.pop }),
          ]).start();
          setDragging(true);
          playSfx('pickup');
          haptic.pick();
        },
        onPanResponderMove: (_e, g) => {
          const { root } = origin.current;
          pan.setValue({ x: g.moveX - root.x, y: g.moveY - root.y });
          lean.move(g.vx);
        },
        onPanResponderRelease: (_e, g) => {
          if (Math.abs(g.dx) < 4 && Math.abs(g.dy) < 4) {
            returnRef.current(false); // just a tap: put it back
            return;
          }
          handleDrop.current(g.moveX, g.moveY);
        },
        onPanResponderTerminate: () => returnRef.current(false),
      }),
    [measure, pan, grab, size, tilt, show, lean],
  );

  const skip = () => {
    if (!current || reviewing) return;
    record(current, null, 0, 0);
  };

  // ---- layout -------------------------------------------------------------
  const total = questions.length;
  const anchor = current
    ? { left: -(current.cx - current.bbox[0]) * scale, top: -(current.cy - current.bbox[1]) * scale - lift }
    : { left: 0, top: 0 };

  const topBar = (
    <GameTopBar
      s={s}
      board={board}
      title={`${map.id === 'india' ? 'Drag the State' : 'World Explorer'}${group ? ` · ${group}` : ''}`}
      subtitle={mode === 'inline' ? 'Inline' : 'Outline'}
      done={answers.length}
      total={total}
      stars={stars}
      streak={streak}
      extra={<StatPill s={s}>{average === null ? '—' : `${average}%`}</StatPill>}
    />
  );

  const panel = finished ? (
    <RoundResults
      s={s}
      board={board}
      scores={answers.map((a) => a.placement?.accuracy ?? 0)}
      names={answers.map((a) => a.region.name)}
      points={points}
      stars={stars}
      newBest={newBest}
      onAgain={restart}
      onHome={() => router.replace('/')}
    />
  ) : current ? (
    <Card lip={board ? 8 : 6} style={[board ? { width: s(360), padding: s(22), gap: s(14) } : [styles.sheet, { gap: 12 }], styles.panel]}>
      {/* content scrolls if it is taller than the screen; the action button below always stays visible */}
      <ScrollView style={styles.panelScroll} contentContainerStyle={{ gap: board ? s(16) : 12 }} showsVerticalScrollIndicator={false}>
      <View style={board ? { gap: s(16) } : { flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={board ? { gap: s(2) } : { flex: 1, gap: 2 }}>
          <Label size={s(11)}>{needsFix ? 'Now place it correctly' : reviewing ? 'Result' : `Find & place this ${map.unit}`}</Label>
          <Text style={[styles.name, { fontSize: s(board ? 38 : 26), lineHeight: s(board ? 44 : 30) }]} numberOfLines={2}>
            {current.name}
          </Text>
          {!reviewing && (
            <Text style={[styles.sub, { fontSize: s(14) }]}>
              {dragging ? 'Drop it where you think it is!' : 'Drag the shape onto the map'}
            </Text>
          )}
        </View>

        <View
          ref={cardRef}
          onLayout={() => requestAnimationFrame(measure)}
          {...responder.panHandlers}
          style={[
            styles.tray,
            { width: cardBox + s(28), height: cardBox + s(28), borderRadius: s(20) },
            reviewing && !needsFix && { borderColor: colors.line, backgroundColor: colors.bg },
            needsFix && { borderColor: colors.mint, backgroundColor: '#E8FBF3' },
            Platform.OS === 'web' &&
              ({ cursor: reviewing && !needsFix ? 'default' : dragging ? 'grabbing' : 'grab', touchAction: 'none', userSelect: 'none' } as object),
          ]}
          accessibilityLabel={`Shape of ${current.name}. Drag it onto the map.`}
        >
          {/* the piece gently bobs to invite a drag (GPU loop) */}
          <Looping
            on={!dragging && (!reviewing || needsFix)}
            pointerEvents="none"
            style={{ opacity: dragging || (reviewing && !needsFix) ? 0.2 : 1 }}
            from={{ transform: [{ translateY: 0 }] }}
            to={{ transform: [{ translateY: -6 }] }}
            duration={900}
            smooth
            alternate
          >
            <RegionShape region={current} scale={pieceScale} inline={mode === 'inline'} strokePx={board ? 2.5 : 2} depthPx={board ? 7 : 5} />
          </Looping>
        </View>
      </View>

      {answer && <ResultBlock answer={answer} s={s} board={board} streak={streak} map={map} mode={mode} />}
      {needsFix && (
        <View style={[styles.fix, { padding: s(12), borderRadius: s(16), gap: s(4) }]}>
          <Text style={[styles.fixTitle, { fontSize: s(15) }]}>Now drag {current.name} into the glowing spot</Text>
          <Text style={[styles.sub, { fontSize: s(13) }]}>Placing it yourself helps you remember it. No points, just practice!</Text>
        </View>
      )}
      {reviewing && fixed && (
        <Text style={[styles.fixDone, { fontSize: s(14) }]}>Great, now you know where {current.name} is!</Text>
      )}
      </ScrollView>

      {needsFix ? null : reviewing ? (
        <Button
          label={index + 1 >= total ? 'See results' : 'Next'}
          variant={answer?.placement && answer.placement.accuracy >= 100 ? 'sun' : 'primary'}
          size={s(18)}
          onPress={next}
        />
      ) : (
        <View style={{ flexDirection: 'row', justifyContent: board ? 'flex-start' : 'flex-end' }}>
          <Button label="Skip" variant="soft" size={s(14)} onPress={skip} />
        </View>
      )}
    </Card>
  ) : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <View
        ref={rootRef}
        style={styles.root}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          rootSize.current = { w: width, h: height };
          setOverlay({ w: width, h: height });
          requestAnimationFrame(measure);
        }}
      >
        {topBar}
        <View style={[styles.body, board ? { flexDirection: 'row', padding: s(16), paddingTop: s(4), gap: s(16) } : { flexDirection: 'column' }]}>
          <View style={[styles.mapWrap, board ? { borderRadius: s(28) } : { marginHorizontal: 10, marginBottom: 10, borderRadius: 22 }]}>
            <OceanBackdrop />
            <View ref={mapRef} style={styles.mapInner} onLayout={onMapLayout}>
              {scale > 0 && (
                <MapCanvas
                  data={map.data}
                  view={view}
                  focusGroup={group}
                  scale={scale}
                  scores={scores}
                  showBorders={mode === 'inline'}
                  showInner={mode === 'inline'}
                  attempt={attempt}
                />
              )}
              {needsFix && current && scale > 0 && (
                <RegionHighlight
                  region={current}
                  view={view}
                  scale={scale}
                  inset={{ left: (mapBox.w - view.w * scale) / 2, top: (mapBox.h - view.h * scale) / 2 }}
                  color={colors.mint}
                  rise={(Math.max(3, Math.min(9, scale * 9)) / scale) * 0.7}
                  blink
                />
              )}
            </View>
            <View style={[styles.compass, { top: s(10), right: s(10) }]} pointerEvents="none">
              <CompassRose size={s(board ? 58 : 42)} />
            </View>
            {reviewing && answer?.placement && attempt && (
              <View style={[styles.mapLegend, { padding: s(8), gap: s(12) }]} pointerEvents="none">
                <LegendLine color={colors.primary} label="Your drop" size={s(12)} dashed />
                <LegendLine color={colors.mint} label="Real place" size={s(12)} />
              </View>
            )}
          </View>
          {panel}
        </View>

        {/* The lifted piece stays mounted (hidden) for the whole question, so picking it up never
            has to build its SVG — the first frame of a drag is as smooth as the rest. */}
        {current && scale > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.floating,
              GPU_LAYER,
              {
                opacity: show,
                transform: [
                  { translateX: Animated.add(pan.x, grab.x) },
                  { translateY: Animated.add(pan.y, grab.y) },
                  { rotate: tiltDeg(tilt) },
                  { scale: size },
                ],
              },
            ]}
          >
            <View style={[{ position: 'absolute', left: anchor.left, top: anchor.top }, LIFT_SHADOW]}>
              <RegionShape
                region={current}
                scale={scale}
                inline={mode === 'inline'}
                fill="rgba(108,71,255,0.5)"
                side="rgba(75,46,209,0.6)"
                stroke={colors.primary}
                strokePx={1.6}
                depthPx={4}
                shadow={Platform.OS !== 'web'}
              />
            </View>
            {/* ring marks the drop point — essential for tiny regions */}
            <View style={[styles.ring, { top: -lift - 15, left: -15 }]} />
          </Animated.View>
        )}

        {party && overlay.w > 0 && (
          <Celebration key={party.n} kind={party.kind} origin={party.origin} width={overlay.w} height={overlay.h} caption={party.caption} trigger={party.n} />
        )}
      </View>
    </SafeAreaView>
  );
}

function ResultBlock({ answer, s, board, streak, map, mode }: { answer: Answer; s: (n: number) => number; board: boolean; streak: number; map: MapDefinition; mode: DiagramMode }) {
  const p = answer.placement;
  const r = rate(p?.accuracy ?? 0);
  const low = !p || p.accuracy < 50;
  const districts = mode === 'inline' && answer.region.districts?.length ? ` · ${answer.region.districts.length} districts` : '';
  const distance = p ? (p.km < 10 ? 'Right on the spot' : `Off by ~${String(p.km).replace(/\B(?=(\d{3})+$)/g, ',')} km`) : '';

  if (low) {
    // Motivating, calm feedback for a miss: no red alarm, a clear next step.
    return (
      <View style={[styles.motivate, { padding: s(14), gap: s(8), borderRadius: s(18) }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(10) }}>
          <Pulse>
            <FocusIcon size={s(34)} />
          </Pulse>
          <View style={{ flex: 1 }}>
            {p && (
              <Text style={[styles.pct, { fontSize: s(board ? 30 : 24), color: r.color }]}>
                {p.accuracy}% <Text style={{ fontSize: s(14), fontFamily: fonts.bodyBold }}>{distance}</Text>
              </Text>
            )}
            <Text style={[styles.motivateText, { fontSize: s(15) }]}>{answer.message}</Text>
          </View>
        </View>
        {answer.tip ? <Text style={[styles.tip, { fontSize: s(13) }]}>Tip: {answer.tip}</Text> : null}
      </View>
    );
  }

  return (
    <View style={{ gap: s(6) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(10) }}>
        <Text style={[styles.pct, { fontSize: s(board ? 52 : 38), color: r.color }]}>{p!.accuracy}%</Text>
        <View style={{ gap: 2 }}>
          <StarsRow count={r.stars} size={s(board ? 26 : 20)} />
          <Text style={[styles.rating, { fontSize: s(board ? 18 : 15), color: r.color }]}>{answer.message}</Text>
        </View>
      </View>
      <Text style={[styles.sub, { fontSize: s(14) }]}>
        {distance}
        {districts}
      </Text>
      <View style={{ flexDirection: 'row', gap: s(8), flexWrap: 'wrap' }}>
        <Pill style={{ backgroundColor: colors.primarySoft, borderColor: colors.primarySoft, borderBottomColor: '#D5CBFF' }}>
          <Text style={[styles.pillText, { fontSize: s(13), color: colors.primaryDark }]}>+{answer.points - answer.bonus} pts</Text>
        </Pill>
        {answer.bonus > 0 && (
          <Pill style={{ backgroundColor: '#FFF4EC', borderColor: '#FFD2B8', borderBottomColor: '#FFB48A' }}>
            <FlameIcon size={s(15)} />
            <Text style={[styles.pillText, { fontSize: s(13), color: '#C4561A' }]}>
              {streak} streak +{answer.bonus}
            </Text>
          </Pill>
        )}
      </View>
      {answer.tip ? <Text style={[styles.tip, { fontSize: s(13) }]}>Tip: {answer.tip}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  root: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center' },
  topTitle: { fontFamily: fonts.display, color: colors.ink, flexShrink: 1 },
  topCount: { fontFamily: fonts.black, color: colors.inkSoft },
  progressTrack: { borderRadius: 99, backgroundColor: colors.bgDeep, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99, backgroundColor: colors.primary, overflow: 'hidden' },
  progressShine: { position: 'absolute', left: 6, right: 6, top: 2, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  pillText: { fontFamily: fonts.black, color: colors.ink },
  body: { flex: 1 },
  mapWrap: {
    flex: 1,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#fff',
    borderBottomWidth: 7,
    borderBottomColor: '#8CCBE6',
  },
  mapInner: { flex: 1, margin: 8, alignItems: 'center', justifyContent: 'center' },
  compass: { position: 'absolute' },
  mapLegend: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 12,
  },
  fix: { backgroundColor: '#E8FBF3', borderWidth: 2, borderColor: '#A6EBCB' },
  fixTitle: { fontFamily: fonts.black, color: '#0F7A50' },
  fixDone: { fontFamily: fonts.bodyBold, color: '#0F7A50' },
  sheet: { marginHorizontal: 10, marginBottom: 8, padding: 14, maxHeight: '64%' },
  panel: { flexShrink: 1, overflow: 'hidden' },
  panelScroll: { flexGrow: 0, flexShrink: 1 },
  name: { fontFamily: fonts.display, color: colors.ink },
  sub: { fontFamily: fonts.body, color: colors.inkSoft, lineHeight: 20 },
  pct: { fontFamily: fonts.display, letterSpacing: -1 },
  rating: { fontFamily: fonts.display },
  tip: { fontFamily: fonts.body, color: colors.ink, lineHeight: 19 },
  motivate: { backgroundColor: '#FFF4EE', borderWidth: 2, borderColor: '#FFE0D2' },
  motivateText: { fontFamily: fonts.bodyBold, color: colors.ink, lineHeight: 20 },
  tray: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    borderWidth: 3,
    borderColor: '#C9BBFF',
    borderStyle: 'dashed',
    alignSelf: 'center',
  },
  stat: { flex: 1, alignItems: 'center', backgroundColor: colors.bg, borderWidth: 2, borderColor: colors.line },
  floating: { position: 'absolute', left: 0, top: 0, width: 0, height: 0, overflow: 'visible' },
  ring: { position: 'absolute', width: 30, height: 30, borderRadius: 15, borderWidth: 3, borderColor: colors.primary, backgroundColor: 'rgba(108,71,255,0.12)' },
});
