import { Component, ElementRef, forwardRef, Input, ViewChild } from '@angular/core';
import { AbstractControl, ControlValueAccessor, NG_VALIDATORS, NG_VALUE_ACCESSOR, ValidationErrors, Validator } from '@angular/forms';
import { NgbDropdown } from '@ng-bootstrap/ng-bootstrap';
import { Locale } from '../../../projects/models/locale';

let nextId = 0;

@Component({
  selector: 'app-locale-multi-select',
  templateUrl: './locale-multi-select.component.html',
  styleUrls: ['./locale-multi-select.component.css'],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => LocaleMultiSelectComponent), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => LocaleMultiSelectComponent), multi: true },
  ],
})
export class LocaleMultiSelectComponent implements ControlValueAccessor, Validator {
  @Input() locales: Locale[] = [];
  @Input() readonly = false;
  @ViewChild(NgbDropdown) dropdown: NgbDropdown;
  @ViewChild('search') search: ElementRef<HTMLInputElement>;
  readonly id = `locale-multi-${nextId++}`;
  codes: string[] = [];
  mode: 'all' | 'specific' = 'all';
  query = '';
  expanded = false;
  active = -1;
  disabled = false;
  private change: (value: string[]) => void = () => {};
  private touched: () => void = () => {};
  private validationChanged: () => void = () => {};

  get locked() {
    return this.disabled || this.readonly;
  }
  get visibleCodes() {
    return this.expanded ? this.codes : this.codes.slice(0, 6);
  }
  get results(): Locale[] {
    const selected = new Set(this.codes);
    const tokens = this.normalize(this.query).trim().split(/\s+/).filter(Boolean);
    return (this.locales || []).filter(
      locale =>
        !selected.has(locale.code) &&
        tokens.every(token => this.normalize(`${locale.language} ${locale.region || ''} ${locale.code}`).includes(token)),
    );
  }
  private normalize(value: string) {
    return value.toLowerCase().replace(/_/g, '-');
  }
  localeForCode(code: string): Locale | undefined {
    return (this.locales || []).find(locale => locale.code === code);
  }

  label(code: string) {
    const locale = (this.locales || []).find(item => item.code === code);
    return locale ? `${locale.language}${locale.region ? ' (' + locale.region + ')' : ''}` : code;
  }
  writeValue(value: string[] | null) {
    this.codes = [...(value || [])];
    this.mode = this.codes.length ? 'specific' : 'all';
    this.query = '';
    this.active = -1;
    this.expanded = false;
  }
  registerOnChange(fn: (value: string[]) => void) {
    this.change = fn;
  }
  registerOnTouched(fn: () => void) {
    this.touched = fn;
  }
  registerOnValidatorChange(fn: () => void) {
    this.validationChanged = fn;
  }
  setDisabledState(value: boolean) {
    this.disabled = value;
    if (value) this.dropdown?.close();
  }
  validate(_control: AbstractControl): ValidationErrors | null {
    return this.mode === 'specific' && !this.codes.length ? { localeSelectionRequired: true } : null;
  }
  private emit() {
    this.change([...this.codes]);
    this.validationChanged();
    this.touched();
  }
  selectMode(mode: 'all' | 'specific') {
    if (this.locked) return;
    this.mode = mode;
    this.query = '';
    this.active = -1;
    if (mode === 'all') {
      this.codes = [];
      this.expanded = false;
      this.dropdown?.close();
    }
    this.emit();
  }
  add(locale: Locale) {
    if (this.locked || this.codes.includes(locale.code)) return;
    this.codes = [...this.codes, locale.code];
    this.query = '';
    this.active = -1;
    this.emit();
    this.search?.nativeElement.focus();
    this.dropdown?.open();
  }
  remove(code: string) {
    if (this.locked) return;
    this.codes = this.codes.filter(item => item !== code);
    this.active = -1;
    this.emit();
  }
  clear() {
    if (this.locked) return;
    this.codes = [];
    this.expanded = false;
    this.active = -1;
    this.emit();
  }
  searchChanged(value: string) {
    this.query = value;
    this.active = -1;
    this.dropdown.open();
  }
  keydown(event: KeyboardEvent) {
    if (this.locked) return;
    if (event.key === 'Escape') {
      this.dropdown.close();
      this.active = -1;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const results = this.results;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      event.stopPropagation();
      this.dropdown.open();
      this.active = results.length
        ? this.active < 0
          ? event.key === 'ArrowDown'
            ? 0
            : results.length - 1
          : (this.active + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length
        : -1;
      setTimeout(() => document.getElementById(this.id + '-option-' + this.active)?.scrollIntoView({ block: 'nearest' }));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      if (this.active >= 0 && results[this.active]) this.add(results[this.active]);
    }
  }
}
