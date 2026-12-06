import React, { useMemo } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
export function MemberGrowthChart({ members }: { members: any[] }) {
  const data = useMemo(() => {
    if (!members || members.length === 0) return [];
    
    const countsByMonth: Record<string, number> = {};
    const months: string[] = [];
    
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const monthStr = d.toLocaleString('default', { month: 'short' });
      countsByMonth[monthStr] = 0;
      months.push(monthStr);
    }

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    let baseCount = 0;

    members.forEach(m => {
      const dateStr = m.createdAt || m.created_at;
      if (dateStr) {
        const d = new Date(dateStr);
        if (d < sixMonthsAgo) {
          baseCount++;
        } else {
          const monthStr = d.toLocaleString('default', { month: 'short' });
          if (countsByMonth[monthStr] !== undefined) {
            countsByMonth[monthStr]++;
          }
        }
      } else {
        baseCount++; // Assume older if no date
      }
    });

    let runningTotal = baseCount;

    return months.map(month => {
      runningTotal += countsByMonth[month];
      return {
        name: month,
        members: runningTotal,
      };
    });
  }, [members]);

  return (
    <div style={{ height: 300, width: '100%', marginTop: '16px' }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border-light)" />
          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} dy={8} />
          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} />
          <Tooltip 
            contentStyle={{
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
              backgroundColor: 'var(--color-bg-card)',
              color: 'var(--color-text-primary)',
              boxShadow: 'var(--shadow-md)',
            }}
          />
          <Area type="monotone" dataKey="members" stroke="var(--color-primary)" strokeWidth={2} fill="var(--color-primary)" fillOpacity={0.1} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function OverviewRingChart({ active, pending }: { active: number, pending: number }) {
  const data = [
    { name: 'Active', value: active },
    { name: 'Pending', value: pending },
  ];

  return (
    <div style={{ height: 200, width: '100%', position: 'relative' }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={80}
            paddingAngle={4}
            dataKey="value"
            stroke="none"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={index === 0 ? 'var(--color-status-verified)' : 'var(--color-bg-section-alt)'} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
              backgroundColor: 'var(--color-bg-card)',
              color: 'var(--color-text-primary)',
              boxShadow: 'var(--shadow-md)',
            }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center' }}>
        <div style={{ fontSize: '1.5rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)' }}>{Math.round((active / (active + pending || 1)) * 100)}%</div>
        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Verified</div>
      </div>
    </div>
  );
}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
export function EventParticipationChart({ events }: { events: any[] }) {
  const data = useMemo(() => {
    if (!events || events.length === 0) return [];
    return events.map(e => ({
      name: e.title.length > 10 ? e.title.substring(0, 10) + '...' : e.title,
      attendees: e.attendees || 0
    }));
  }, [events]);

  return (
    <div style={{ height: 300, width: '100%', marginTop: '1rem' }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }} barSize={32}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
          <Tooltip 
            cursor={{ fill: '#f8fafc' }}
            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }}
          />
          <Bar dataKey="attendees" fill="#2D5F8B" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
