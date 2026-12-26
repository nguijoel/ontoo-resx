import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Select, Store } from '@ngxs/store';
import { combineLatest, Observable, Subscription } from 'rxjs';
import { filter, tap } from 'rxjs/operators';
import { Project } from '../../models/project';
import { ClearMessages, DeleteProject, ProjectsState, ReloadCurrentProject, UpdateProject } from '../../stores/projects.state';
import { allowedLocales } from '../../models/locale-settings';
import { IMPORT_FORMATS } from '../../models/import';
import { Locale } from '../../models/locale';
import { GetKnownLocales, TranslationsState } from '../../stores/translations.state';

@Component({
  selector: 'app-project-settings',
  templateUrl: './project-settings.component.html',
  styleUrls: ['./project-settings.component.css'],
})
export class ProjectSettingsComponent implements OnInit, OnDestroy {
  importFormats = IMPORT_FORMATS;
  detailsForm = this.fb.group({
    name: ['', Validators.compose([Validators.required, Validators.pattern('.*[^ ].*')])],
    description: [''],
    fallbackLocale: ['en'],
    defaultExportFormat: ['jsonnested'],
    defaultImportFormat: [''],
    supportedLocales: [[] as string[]],
  });

  @Select(ProjectsState.currentProject)
  project$: Observable<Project | undefined>;

  @Select(TranslationsState.knownLocales)
  knownLocales$: Observable<Locale[]>;

  selectedFallbackLocale: Locale | undefined;

  @Select(ProjectsState.isLoading)
  isLoading$: Observable<boolean>;

  @Select(state => state.projects.errorMessage)
  errorMessage$: Observable<string | undefined>;

  sub: Subscription;

  constructor(
    private fb: FormBuilder,
    private store: Store,
    private route: ActivatedRoute,
  ) {}

  ngOnInit() {
    this.store.dispatch(new ReloadCurrentProject());
    this.store.dispatch(new GetKnownLocales());

    this.sub = combineLatest([this.project$, this.knownLocales$])
      .pipe(
        filter(([project]) => !!project),
        tap(([project, knownLocales]) => {
          const p = project as Project;
          this.name.setValue(p.name);
          this.description.setValue(p.description);
          this.fallbackLocale.setValue(p.fallbackLocale === null ? '' : p.fallbackLocale || 'en');
          this.defaultExportFormat.setValue(p.defaultExportFormat || 'jsonnested');
          this.detailsForm.get('defaultImportFormat').setValue(p.defaultImportFormat || '');
          this.detailsForm.get('supportedLocales').setValue(p.supportedLocales || []);

          const code = (p.fallbackLocale === null ? '' : p.fallbackLocale || 'en').toLowerCase();
          this.selectedFallbackLocale = knownLocales.find(l => l.code.toLowerCase() === code);
        }),
      )
      .subscribe();
    this.sub.add(
      this.detailsForm.get('supportedLocales').valueChanges.subscribe(codes => {
        if (this.selectedFallbackLocale && !allowedLocales([this.selectedFallbackLocale], codes).length) {
          this.selectedFallbackLocale = undefined;
          this.fallbackLocale.setValue('');
        }
      }),
    );
  }

  ngOnDestroy() {
    this.store.dispatch(new ClearMessages());
    this.sub.unsubscribe();
  }

  get name() {
    return this.detailsForm.get('name');
  }

  get description() {
    return this.detailsForm.get('description');
  }

  get fallbackLocale() {
    return this.detailsForm.get('fallbackLocale');
  }

  get defaultExportFormat() {
    return this.detailsForm.get('defaultExportFormat');
  }

  fallbackLocales(locales: Locale[]) {
    return allowedLocales(locales, this.detailsForm.get('supportedLocales').value);
  }

  onFallbackLocaleSelect(locale: Locale | undefined) {
    this.selectedFallbackLocale = locale;
    this.fallbackLocale.setValue(locale?.code || '');
  }

  onSubmit(id: string) {
    if (!this.detailsForm.valid) {
      return;
    }
    this.store.dispatch(new ClearMessages());
    this.store.dispatch(
      new UpdateProject(id, {
        name: this.name.value as string,
        description: this.description.value as string,
        fallbackLocale: this.fallbackLocale.value || null,
        defaultExportFormat: this.defaultExportFormat.value as string,
        defaultImportFormat: this.detailsForm.get('defaultImportFormat').value || null,
        supportedLocales: this.detailsForm.get('supportedLocales').value,
      }),
    );
  }

  onDelete(project: Project) {
    const ok = confirm(`Are you sure you want to delete the project: ${project.name}?`);
    if (!ok) {
      return;
    }
    const response = prompt(`Please type in the project name (${project.name}) to confirm delete.`);
    if (response !== project.name) {
      return;
    }
    this.store.dispatch(new DeleteProject(project.id));
  }

  currentUsage(project: Project): number {
    return project.termsCount * project.localesCount;
  }
}
