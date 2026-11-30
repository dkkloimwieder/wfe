import { Tabs } from '@wfe/components/tabs'

export default function ProjectTabs() {
  return (
    <Tabs defaultValue="summary">
      <Tabs.List aria-label="Project views">
        <Tabs.Trigger value="summary">Summary</Tabs.Trigger>
        <Tabs.Trigger value="activity">Activity</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="summary">Project summary</Tabs.Content>
      <Tabs.Content value="activity">Recent changes</Tabs.Content>
    </Tabs>
  )
}
