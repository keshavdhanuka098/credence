import { PageHead, Panel } from '../components/ui'

export default function Models() {
  return (
    <>
      <PageHead title="Model performance" sub="No trained model exists." />
      <Panel title="NOT_TRAINED">
        <p className="max-w-xl text-mute">Scores come from baseline_rule_engine, a hand-weighted scorecard. No labelled MSME data exists, so there are no accuracy, calibration or confidence figures to show.</p>
      </Panel>
    </>
  )
}
