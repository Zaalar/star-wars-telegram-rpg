import type { Job, JobResult } from '../types';
import { Button, Card, Tag } from '../components/ui';
import { useI18n } from '../i18n';

export function JobsScreen({
  jobs,
  energy,
  planetName,
  lastResult,
  onWork,
  busyAction,
}: {
  jobs: Job[];
  energy: number;
  planetName: string;
  lastResult: JobResult | null;
  onWork: (jobId: number) => Promise<void>;
  busyAction: string | null;
}) {
  const { t } = useI18n();

  return (
    <div>
      <div className="row" style={{ marginBottom: 16 }}>
        <strong style={{ fontFamily: 'var(--font-display)' }}>☀ {planetName}</strong>
        <span className="muted">{jobs.length} {t('jobs.count')}</span>
      </div>

      {lastResult ? (
        <div className={`work-result ${lastResult.risk.happened ? 'danger' : 'success'}`}>
          <div>
            <span>{lastResult.job.name}</span>
            <strong>+{lastResult.rewards.credits} {t('common.credits')} · +{lastResult.rewards.exp} {t('common.exp')}</strong>
          </div>
          <p>{lastResult.risk.narrative}</p>
          {lastResult.rewards.riskPenalty ? <small>-{lastResult.rewards.riskPenalty} {t('common.credits')} из-за осложнений</small> : null}
        </div>
      ) : null}

      {jobs.map((job) => {
        const shownRisk = job.effectiveRiskChance ?? job.riskChance;
        const riskVariant = shownRisk >= 20 ? 'danger' : shownRisk >= 10 ? 'gold' : 'success';
        const alignmentVariant = job.alignmentDelta > 0 ? 'success' : job.alignmentDelta < 0 ? 'danger' : '';
        return (
          <Card key={job.id}>
            <div className="row">
              <strong>{job.name}</strong>
              <Tag variant={riskVariant}>{shownRisk}% {t('jobs.risk')}</Tag>
            </div>
            <p className="muted" style={{ fontSize: 12 }}>{job.description}</p>
            <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'flex-start' }}>
              <span className="muted">⚡ <b>{job.energyCost}</b></span>
              <span className="muted">◆ <b>{job.rewardMin}-{job.rewardMax}</b></span>
              <span className="muted">★ <b>{job.expReward} EXP</b></span>
              {job.skillLabel ? <Tag>{job.skillLabel}</Tag> : null}
              <Tag variant={alignmentVariant}>{job.alignmentDelta === 0 ? t('jobs.neutral') : `${job.alignmentDelta > 0 ? '+' : ''}${job.alignmentDelta} ${t('jobs.align')}`}</Tag>
            </div>
            <Button block style={{ marginTop: 12 }} onClick={() => onWork(job.id)} disabled={energy < job.energyCost || Boolean(busyAction)}>
              {busyAction === `job-${job.id}` ? t('jobs.working') : t('jobs.work')}
            </Button>
          </Card>
        );
      })}
    </div>
  );
}
