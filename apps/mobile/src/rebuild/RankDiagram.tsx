import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { Copy, Heading, Panel, useColors } from './ui';
import { diagramCards } from './rank-diagram.js';
import type { D1RankProfile } from './rank-profile.js';
import type { LocalReference } from '../strength-local';

const front = require('../../assets/blueprint/front.webp');
const back = require('../../assets/blueprint/back.webp');
// Approximate callouts identify the associated discipline, not an anatomical measurement.
const points = [
  { x: 74, y: 108, labelX: 19, labelY: 80 },
  { x: 112, y: 75, labelX: 151, labelY: 47 },
  { x: 110, y: 223, labelX: 20, labelY: 247 },
  { x: 222, y: 156, labelX: 300, labelY: 180 },
];

export function RankDiagram({ profile, ranks, references, onChoose }: { profile: D1RankProfile | null; ranks: { id: string; name: string }[]; references: Record<string, LocalReference>; onChoose: (id: string) => void }) {
  const R = useColors();
  const cards = diagramCards(profile, ranks);
  return <Panel style={{ gap: 12 }}>
    <Heading size={18}>Your rank blueprint</Heading>
    <Copy>Each marker links a discipline to a related region, not a separate muscle rank. Official results come from your connected rank profile; self-reported ranks use your local assessments and are not official or verified.</Copy>
    <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center', aspectRatio: 320 / 300 }} accessibilityLabel="Front and back anatomical figures with numbered discipline markers">
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <Image source={front} resizeMode="contain" accessibilityLabel="Front anatomical figure" style={{ width: '50%', height: '100%' }} />
        <Image source={back} resizeMode="contain" accessibilityLabel="Back anatomical figure" style={{ width: '50%', height: '100%' }} />
      </View>
      <Svg pointerEvents="none" viewBox="0 0 320 300" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%' }}>
        {points.map((point, index) => <React.Fragment key={cards[index].id}>
          <Line x1={point.x} y1={point.y} x2={point.labelX} y2={point.labelY} stroke={cards[index].color} strokeWidth="1.5" />
          <Circle cx={point.x} cy={point.y} r="3" fill={cards[index].color} />
          <Circle cx={point.labelX} cy={point.labelY} r="11" fill={R.surface2} stroke={cards[index].color} strokeWidth="1.5" />
          <SvgText x={point.labelX} y={point.labelY + 4} textAnchor="middle" fontSize="11" fontWeight="bold" fill={R.text}>{index + 1}</SvgText>
        </React.Fragment>)}
      </Svg>
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {cards.map((card) => <Pressable key={card.id} accessibilityRole="button" accessibilityLabel={`Log ${card.discipline} assessment`} onPress={() => onChoose(card.id)} style={{ flexGrow: 1, flexBasis: 210, padding: 12, gap: 4, borderRadius: 12, borderWidth: 1, borderColor: R.line, borderLeftWidth: 3, borderLeftColor: card.color, backgroundColor: R.surface2 }}>
        <Text style={{ color: R.text, fontWeight: '800', fontSize: 14 }}>{card.number}. {card.region} · {card.discipline}</Text>
        {card.verified ? <Text style={{ color: card.color, fontWeight: '800' }}>MONTE Verified · {card.verified}</Text> : null}
        {card.provisional ? <Text style={{ color: card.color, fontWeight: '800' }}>Provisional · {card.provisional}</Text> : null}
        {references[card.id]?.status === 'ranked' ? <Text style={{ color: card.color, fontWeight: '700' }}>{references[card.id].resultType === 'estimated' ? 'Estimated rating' : 'Self-reported rating'} · {ranks.find(rank => rank.id === references[card.id].rankId)?.name || references[card.id].rankId}</Text> : null}
        {references[card.id]?.status === 'below-first' ? <Text style={{ color: card.color, fontWeight: '700' }}>Below Debitan · {references[card.id].resultType === 'estimated' ? 'estimated' : 'self-reported'}</Text> : null}
        {references[card.id]?.status === 'unsupported' ? <Copy>Saved · no rating for this reference category or bodyweight.</Copy> : null}
        {references[card.id] ? <Copy>Device-only · not official or independently verified</Copy> : null}
        {references[card.id]?.verificationRequired ? <Copy>Higher result requires a tested lift and independent review.</Copy> : null}
        {card.pending ? <Copy>Review pending</Copy> : null}
        {card.state === 'draft' ? <Copy>Official standard not published</Copy> : card.state === 'unranked' && !references[card.id] ? <Copy>No rank yet</Copy> : null}
        <Text style={{ color: card.color, fontSize: 12, fontWeight: '800' }}>Log assessment ›</Text>
      </Pressable>)}
    </View>
    <Copy>Four independent discipline ranks; there is no combined body or overall rank.</Copy>
  </Panel>;
}
