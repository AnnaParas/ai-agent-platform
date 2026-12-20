import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-skills-page',
  template: `<h1>Agent Skills</h1>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkillsPage {}
