"use client";

import { TextField } from "./field";
import { Panel } from "./panel";
import { SkillsPanel } from "./skills-panel";

export function AboutView() {
  return (
    <div className="flex flex-col gap-6">
      <Panel title="About you">
        <div className="flex flex-col gap-5">
          <TextField path="about.title" />
          <TextField isLong path="about.description" />
        </div>
      </Panel>
      <SkillsPanel />
      <Panel
        description="Empty fields are not shown on the website."
        title="Contact and location"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField path="site.email" type="email" />
          <TextField path="site.linkedIn" type="url" />
          <TextField path="location.city" />
          <TextField path="location.country" />
        </div>
      </Panel>
      <Panel
        description="How the website appears in Google and in the browser tab."
        title="Search engines"
      >
        <div className="flex flex-col gap-5">
          <TextField path="site.name" />
          <TextField path="site.description" />
        </div>
      </Panel>
    </div>
  );
}
