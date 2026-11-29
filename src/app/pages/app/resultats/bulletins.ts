import {
    ChangeDetectionStrategy, Component, inject, OnInit, signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet, UpperCasePipe } from '@angular/common';
import { TranslocoDirective } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { EleveService, EleveResponse } from '@/app/core/services/eleve.service';
import { EtablissementService } from '@/app/core/services/etablissement.service';
import { ParametrageService, SequenceResponse, TrimestreResponse } from '@/app/core/services/parametrage.service';
import {
    ResultatsService, MoyennesResponse, MoyenneTrimestreResponse,
    BulletinSequenceDto, BulletinGroupeDto, BulletinLigneDto,
    EvolutionPointDto
} from '@/app/core/services/resultats.service';

type Opt = { label: string; value: string };
type Mode = 'sequence' | 'trimestre';

@Component({
    selector: 'app-bulletins',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        FormsModule, TranslocoDirective, UpperCasePipe, NgTemplateOutlet,
        ButtonModule, InputTextModule, SelectModule, MessageModule, SkeletonModule
    ],
    styles: [`
        :host { display: block; padding: 24px; max-width: 900px; }
        h1 { font-size: 22px; font-weight: 700; margin: 0 0 6px; color: var(--color-text); }
        .bl-sub { font-size: 13px; color: var(--color-text-muted); margin: 0 0 20px; }

        /* ── Mode toggle ── */
        .bl-mode-bar {
            display: flex; gap: 0; margin-bottom: 24px;
            border: 1px solid var(--color-border); border-radius: var(--radius-md);
            overflow: hidden; width: fit-content;
        }
        .bl-mode-btn {
            padding: 8px 20px; font-size: 13px; font-weight: 600;
            background: var(--color-surface); color: var(--color-text-muted);
            border: none; cursor: pointer; transition: background 0.15s, color 0.15s;
        }
        .bl-mode-btn:not(:last-child) { border-right: 1px solid var(--color-border); }
        .bl-mode-btn.active {
            background: var(--color-primary); color: #fff;
        }
        .bl-mode-btn:not(.active):hover { background: var(--color-surface-alt); color: var(--color-text); }

        /* ── Étapes ── */
        .bl-step { margin-bottom: 24px; }
        .bl-step-header {
            display: flex; align-items: center; gap: 10px; margin-bottom: 10px;
        }
        .bl-step-num {
            width: 24px; height: 24px; border-radius: 50%;
            background: var(--color-primary); color: #fff;
            font-size: 12px; font-weight: 700;
            display: flex; align-items: center; justify-content: center;
            flex-shrink: 0;
        }
        .bl-step-label { font-size: 13px; font-weight: 700; color: var(--color-text); }
        .bl-step--done .bl-step-num { background: #15803d; }

        /* ── Recherche ── */
        .bl-search-wrap { display: flex; gap: 10px; align-items: center; }
        .bl-search-input { flex: 1; }

        /* ── Résultats recherche ── */
        .bl-results {
            max-height: 220px; overflow-y: auto;
            border: 1px solid var(--color-border); border-radius: var(--radius-md);
            margin-top: 10px;
        }
        .bl-result-row {
            padding: 10px 14px; cursor: pointer; font-size: 13px;
            border-bottom: 1px solid var(--color-border);
            display: flex; justify-content: space-between; align-items: center;
        }
        .bl-result-row:last-child { border-bottom: 0; }
        .bl-result-row:hover { background: var(--color-primary-soft); }
        .bl-matricule { font-family: monospace; font-size: 11px; color: var(--color-text-muted); }

        /* ── Élève sélectionné ── */
        .bl-selected-banner {
            background: var(--color-primary-soft); border: 1px solid var(--color-primary);
            border-radius: var(--radius-md); padding: 11px 16px;
            display: flex; justify-content: space-between; align-items: center;
            margin-top: 10px; font-size: 14px; font-weight: 600; color: var(--color-primary);
        }

        /* ── Tableau moyennes (trimestre) ── */
        .bl-moy-section { margin-top: 24px; }
        .bl-moy-title {
            font-size: 14px; font-weight: 700; color: var(--color-text);
            margin-bottom: 10px;
            display: flex; align-items: center; gap: 8px;
        }
        .bl-table-wrap { border: 1px solid var(--color-border); border-radius: var(--radius-md); overflow: hidden; margin-bottom: 16px; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        thead th {
            background: var(--color-surface-alt); padding: 10px 14px;
            text-align: left; font-weight: 700; font-size: 11px;
            text-transform: uppercase; letter-spacing: 0.5px; color: var(--color-text-muted);
            border-bottom: 1px solid var(--color-border);
        }
        thead th:not(:first-child) { text-align: center; }
        tbody tr { border-bottom: 1px solid var(--color-border); }
        tbody tr:last-child { border-bottom: 0; }
        tbody tr:hover { background: var(--color-surface-alt); }
        tbody td { padding: 9px 14px; color: var(--color-text); }
        tbody td:not(:first-child) { text-align: center; }
        tbody td.td-poids { color: var(--color-text-muted); }
        td.td-moy-tri { font-weight: 700; color: var(--color-primary); }
        .bl-moy-generale {
            display: flex; justify-content: flex-end; align-items: center; gap: 14px;
            padding: 12px 16px; border-top: 2px solid var(--color-border);
            background: var(--color-surface-alt);
            font-weight: 700; font-size: 14px; color: var(--color-text);
        }
        .bl-moy-val { font-size: 20px; font-weight: 800; color: var(--color-primary); }
        .bl-actions { display: flex; justify-content: flex-end; }

        /* ── Bulletin complet (séquence) ── */
        .bul-wrap {
            margin-top: 20px;
            border: 2px solid #333;
            font-size: 11px; color: #000;
            font-family: Arial, sans-serif;
        }
        /* ── Bulletin anglophone ── */
        .bul-ang .bul-ang-grade { font-weight: 700; }
        .bul-ang .bul-ang-grade.A { color: #15803d; }
        .bul-ang .bul-ang-grade.B { color: #1d4ed8; }
        .bul-ang .bul-ang-grade.C { color: #92400e; }
        .bul-ang .bul-ang-grade.D { color: #b45309; }
        .bul-ang .bul-ang-grade.E { color: #b91c1c; }
        .bul-header {
            display: grid; grid-template-columns: 1fr auto 1fr;
            border-bottom: 1px solid #333; padding: 8px;
        }
        .bul-logo-col { text-align: center; }
        .bul-logo-img { max-height: 60px; }
        .bul-title-col { text-align: center; padding: 2px 16px; display: flex; flex-direction: column; align-items: center; gap: 2px; }
        .bul-stars { color: #E8650A; font-size: 9px; letter-spacing: 3px; }
        .bul-title { font-size: 13px; font-weight: 900; letter-spacing: 1px; }
        .bul-annee { font-size: 11px; color: #111; }
        .bul-eleve-info { display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px solid #333; }
        .bul-info-cell { padding: 4px 8px; font-size: 10px; }
        .bul-info-cell b { font-weight: 700; }
        .bul-table { width: 100%; border-collapse: collapse; }
        .bul-table th, .bul-table td {
            border: 1px solid #aaa; padding: 3px 5px; font-size: 10px; text-align: center;
        }
        .bul-table th { background: #1E7A3C; color: #fff; font-weight: 700; font-size: 9px; white-space: nowrap; letter-spacing:.02em; }
        .bul-table td.bul-td-matiere { text-align: left; font-size: 10px; padding-left: 6px; color: #111; line-height: 1.4; }
        .bul-table .bul-td-ens { display: block; font-size: 9px; color: #666; font-style: italic; margin-top: 1px; }
        .bul-groupe-row td {
            font-weight: 700; font-size: 10px; color: #fff;
            border-top: 1.5px solid rgba(0,0,0,.25); border-bottom: 1.5px solid rgba(0,0,0,.25);
            padding: 4px 6px;
        }
        .bul-groupe-row td:first-child { text-align: left; }
        .bul-groupe-1 td { background: #1E7A3C; }
        .bul-groupe-2 td { background: #2a9448; }
        .bul-groupe-3 td { background: #E8650A; }
        .bul-bande-row td {
            background: #1a1a1a; color: #fff; font-weight: 700; font-size: 10px;
            border-top: 2px solid #111; border-bottom: 2px solid #111;
            padding: 4px 6px; letter-spacing:.02em;
        }
        .bul-bottom { display: grid; grid-template-columns: 1fr 1fr; border-top: 2px solid #333; align-items: start; }
        .bul-travail, .bul-discipline { padding: 6px; }
        .bul-section-title { font-weight: 700; font-size: 10px; margin-bottom: 4px; border-bottom: 1px solid #aaa; padding-bottom: 2px; }
        .bul-sumtable { width: 100%; border-collapse: collapse; font-size: 8.5px; }
        .bul-sumtable th, .bul-sumtable td { border: 1px solid #aaa; padding: 2px 3px; text-align: center; }
        .bul-sumtable th { background: #e8e8e8; font-weight: 700; white-space: nowrap; font-size: 7.5px; }
        .bul-print-bar {
            display: flex; justify-content: flex-end; gap: 10px; align-items: center;
            padding: 10px 0 6px;
        }
        /* ── Bande eleve redesignee ── */
        .bul-student-band {
            display: grid; grid-template-columns: 58px 1fr auto;
            gap: 8px; padding: 6px 8px;
            border-bottom: 1px solid #333;
            border-left: 4px solid #1E7A3C;
            align-items: center;
        }
        .bul-photo-box {
            width: 54px; height: 66px; background: #e8e8e8;
            border: 1px solid #bbb; display: flex; align-items: center;
            justify-content: center; font-size: 7px; color: #888;
            text-align: center; flex-shrink: 0;
        }
        .bul-student-name { font-size: 13px; font-weight: 800; margin-bottom: 3px; }
        .bul-student-meta { font-size: 8.5px; color: #444; line-height: 1.6; }
        .bul-student-meta b { color: #111; }
        .bul-student-right { text-align: right; font-size: 8.5px; color: #444; }
        .bul-student-right b { display: block; color: #111; font-size: 9px; }
        .bul-contact-right { text-align: right; font-size: 8px; line-height: 1.6; color: #111; }
        .bul-contact-right b { font-size: 10.5px; display: block; margin-bottom: 2px; }
        .bul-barcode { margin-top: 4px; display: flex; justify-content: flex-end; }
        .bul-rang-band { font-size: 9px; color: #111; margin-top: 2px; }
        .bul-prof-line { font-size: 7.5px; color: #555; font-style: italic; margin-top: 1px; }
        .bul-rang-1 { color: #E8650A; font-weight: 700; }
        .bul-moy-hi  { color: #1E7A3C; font-weight: 700; }
        .bul-moy-mid { color: #b06000; font-weight: 700; }
        .bul-moy-lo  { color: #c0392b; font-weight: 700; }
        .bul-stamp-row {
            display: flex; justify-content: flex-end;
            padding: 4px 10px 6px; border-top: 1px solid #ddd;
        }
        .bul-stamp {
            width: 70px; height: 70px; border-radius: 50%;
            border: 2.5px solid #1E7A3C; display: flex;
            flex-direction: column; align-items: center; justify-content: center;
            opacity: .55; color: #1E7A3C; font-size: 6px; font-weight: 700;
            text-align: center; letter-spacing: .05em; line-height: 1.4;
            font-family: Arial, sans-serif;
        }
        /* SCOLAIRE inline dans le tbody */
        .bul-scolaire-tr td {
            background: #1a1a1a; color: #fff; font-weight: 700; font-size: 9.5px;
            border-top: 2px solid #111; border-bottom: 2px solid #111;
            padding: 4px 6px; letter-spacing:.02em;
        }
        /* ── Histogramme integre au bulletin (bas-gauche, style imprime) ── */
        .bul-evo-row {
            display: grid; grid-template-columns: 198px 1fr;
            border-top: 1px solid #333;
        }
        .bul-evo-chart { border-right: 1px solid #ccc; padding: 4px 2px 0; }
        .bul-evo-sigs {
            display: grid; grid-template-columns: 1fr 1fr 1fr;
            padding: 6px 8px 4px; gap: 6px; align-items: start;
        }
        .bul-evo-sig { text-align: center; }
        .bul-evo-sig-title {
            font-size: 7.5px; font-weight: 700; color: #111;
            border-bottom: 1px solid #444; padding-bottom: 2px; margin-bottom: 26px;
        }
        .bul-evo-sig-name { font-size: 7px; color: #666; font-style: italic; margin-top: 2px; }

        /* ── Graphique évolution (navigation) ── */
        .bl-chart-card {
            margin-top: 20px; margin-bottom: 24px;
            background: var(--color-surface);
            border: 1px solid var(--color-border);
            border-radius: var(--radius-md);
            padding: 16px 16px 10px;
        }
        .bl-chart-title {
            font-size: 14px; font-weight: 700; color: var(--color-text);
            margin-bottom: 12px;
            display: flex; align-items: center; gap: 8px;
        }
        .bl-chart-name { font-weight: 400; color: var(--color-text-muted); font-size: 12px; }
        .bl-chart-wrap { overflow-x: auto; }
        .bl-chart-svg { width: 100%; min-width: 320px; display: block; }
        .bl-chart-empty {
            text-align: center; padding: 32px; font-size: 13px;
            color: var(--color-text-muted);
        }
        .bl-chart-legend {
            display: flex; gap: 20px; justify-content: center; margin-top: 8px;
            font-size: 12px; color: var(--color-text-muted);
        }
        .bl-chart-legend-item {
            display: flex; align-items: center; gap: 6px;
        }
        .bl-chart-legend-svg { overflow: visible; }

        /* SVG chart elements */
        .chart-grid      { stroke: var(--color-border); stroke-width: 1; }
        .chart-mean      { stroke: #ef4444; stroke-width: 1.5; stroke-dasharray: 6 3; }
        .chart-area      { fill: var(--color-primary); opacity: 0.12; }
        .chart-line      { stroke: var(--color-primary); stroke-width: 2.5; fill: none; stroke-linecap: round; stroke-linejoin: round; }
        .chart-dot       { fill: var(--color-primary); stroke: var(--color-surface); stroke-width: 2.5; cursor: pointer; transition: r 0.12s ease; }
        .chart-dot-null  { fill: var(--color-border); stroke: var(--color-surface); stroke-width: 2; }
        .chart-pt-label  { fill: var(--color-primary); font-weight: 700; font-size: 11px; text-anchor: middle; font-family: system-ui, sans-serif; }
        .chart-y-lbl     { fill: var(--color-text-muted); font-size: 11px; text-anchor: end; dominant-baseline: middle; font-family: system-ui, sans-serif; }
        .chart-y-lbl--10 { fill: #ef4444; font-weight: 700; }
        .chart-x-lbl     { fill: var(--color-text-muted); font-size: 11px; text-anchor: middle; dominant-baseline: hanging; font-family: system-ui, sans-serif; }
        .chart-tip-bg    { fill: var(--color-surface); stroke: var(--color-border); filter: drop-shadow(0 2px 4px rgba(0,0,0,0.12)); }
        .chart-tip-seq   { fill: var(--color-text-muted); font-size: 10px; font-family: system-ui, sans-serif; }
        .chart-tip-moy   { fill: var(--color-primary); font-size: 13px; font-weight: 700; font-family: system-ui, sans-serif; }
        .chart-tip-rank  { fill: var(--color-text); font-size: 11px; font-family: system-ui, sans-serif; }

        @media print {
            .bul-print-bar { display: none; }
            :host { padding: 0; }
            .bl-step, .bl-mode-bar, h1, .bl-sub, .bl-chart-card { display: none; }
            /* Forcer la reproduction des couleurs de fond à l'impression */
            * {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                color-adjust: exact !important;
            }
        }
    `],
    template: `
    <ng-container *transloco="let t; scope: 'app'; prefix: 'app'">
        <h1>
            <i class="pi pi-file-pdf mr-2" style="color:var(--color-primary)"></i>
            {{ t('resultats.bulletins.titre') }}
        </h1>
        <p class="bl-sub">{{ t('resultats.bulletins.sousTitre') }}</p>

        <!-- ── Sélecteur de mode ── -->
        <div class="bl-mode-bar">
            <button class="bl-mode-btn" [class.active]="mode() === 'sequence'"
                (click)="setMode('sequence')">
                <i class="pi pi-list mr-1"></i>{{ t('resultats.bulletins.modeSequence') }}
            </button>
            <button class="bl-mode-btn" [class.active]="mode() === 'trimestre'"
                (click)="setMode('trimestre')">
                <i class="pi pi-calendar mr-1"></i>{{ t('resultats.bulletins.modeTrimestre') }}
            </button>
        </div>

        <!-- ════════════════ MODE SÉQUENCE ════════════════ -->
        @if (mode() === 'sequence') {

            <!-- Étape 1 : Séquence -->
            <div class="bl-step" [class.bl-step--done]="selectedSequenceId()">
                <div class="bl-step-header">
                    <span class="bl-step-num">1</span>
                    <span class="bl-step-label">{{ t('resultats.bulletins.etape1') }}</span>
                </div>
                <p-select
                    [ngModel]="selectedSequenceId()"
                    (ngModelChange)="onSequenceChange($event)"
                    [options]="sequenceOptions()"
                    optionLabel="label" optionValue="value"
                    [showClear]="true"
                    [placeholder]="t('resultats.bulletins.choisirSequence')"
                    [loading]="loadingSequences()"
                    style="min-width:260px">
                </p-select>
            </div>

            <!-- Étape 2 : Élève (séquence) -->
            <div class="bl-step">
                <div class="bl-step-header">
                    <span class="bl-step-num">2</span>
                    <span class="bl-step-label">{{ t('resultats.bulletins.etape2') }}</span>
                </div>
                @if (!selectedEleve()) {
                    <div class="bl-search-wrap">
                        <input pInputText class="bl-search-input"
                            [(ngModel)]="searchQuery"
                            [disabled]="!selectedSequenceId()"
                            [placeholder]="selectedSequenceId()
                                ? t('resultats.bulletins.recherchePlaceholder')
                                : t('resultats.bulletins.rechercheDisablee')"
                            (ngModelChange)="onSearchChange()">
                    </div>
                    @if (searchQuery.length > 0 && searchQuery.length < 2) {
                        <small style="color:var(--color-text-muted);margin-top:4px;display:block;font-size:12px">
                            {{ t('resultats.bulletins.miniCaracteres') }}
                        </small>
                    }
                    @if (searchLoading()) {
                        <div class="bl-results">
                            @for (i of [1,2,3]; track i) {
                                <div class="bl-result-row">
                                    <p-skeleton width="200px" height="14px"></p-skeleton>
                                    <p-skeleton width="80px" height="14px"></p-skeleton>
                                </div>
                            }
                        </div>
                    } @else if (eleveResults().length > 0) {
                        <div class="bl-results">
                            @for (eleve of eleveResults(); track eleve.id) {
                                <div class="bl-result-row" (click)="selectEleve(eleve)">
                                    <span>{{ eleve.prenom }} {{ eleve.nom }} — {{ eleve.classeLibelle }}</span>
                                    <span class="bl-matricule">{{ eleve.matricule }}</span>
                                </div>
                            }
                        </div>
                    }
                } @else {
                    <div class="bl-selected-banner">
                        <span>{{ selectedEleve()!.prenom }} {{ selectedEleve()!.nom }} — {{ selectedEleve()!.classeLibelle }}</span>
                        <p-button [label]="t('resultats.bulletins.changerEleve')"
                            icon="pi pi-times" severity="secondary" size="small"
                            (onClick)="clearEleve()">
                        </p-button>
                    </div>
                }
            </div>

            <!-- Graphique évolution -->
            @if (selectedEleve()) {
                <ng-container *ngTemplateOutlet="chartEvolution"></ng-container>
            }

            <!-- Bulletin séquence complet -->
            @if (loadMoyError()) {
                <p-message severity="error" [text]="t('resultats.bulletins.erreurMoyennes')"></p-message>
            }
            @if (loadingMoy()) {
                <p-skeleton height="400px" borderRadius="8px"></p-skeleton>
            }
            @if (bulletin(); as bul) {
                <div class="bul-print-bar">
                    <p-button [label]="t('resultats.bulletins.imprimer')" icon="pi pi-print"
                        severity="secondary" size="small" (onClick)="onPrint()">
                    </p-button>
                </div>

                <!-- ══ BULLETIN FRANCOPHONE ══ -->
                @if (bul.sousSysteme !== 'ANGLOPHONE') {
                <div class="bul-wrap">
                    <!-- En-tête -->
                    <div class="bul-header">
                        <div>
                            <div style="font-size:9px;line-height:1.5">
                                REPUBLIQUE DU CAMEROUN<br>
                                Ministère des Enseignements Secondaires<br>
                                Délégation Régionale du Centre
                            </div>
                        </div>
                        <div class="bul-title-col">
                            @if (etablissement.logoUrl()) {
                                <img [src]="etablissement.logoUrl()" alt="Logo" style="width:58px;height:58px;border-radius:50%;object-fit:cover;">
                            } @else {
                                <div style="width:58px;height:58px;border-radius:50%;background:#e8e8e8;border:1px solid #bbb;display:flex;align-items:center;justify-content:center;font-size:7px;color:#888;text-align:center">Logo</div>
                            }
                            <div class="bul-stars">★ ★ ★</div>
                            <div class="bul-title">BULLETIN — {{ bul.sequenceLibelle | uppercase }}</div>
                            <div class="bul-annee">Année scolaire {{ bul.anneeScolaire }} &bull; Période : {{ trimestreFromSeq(bul.sequenceLibelle) }}</div>
                        </div>
                        <div class="bul-contact-right">
                            <b>{{ bul.etablissementNom }}</b>
                            @if (etablissement.adresse()) { {{ etablissement.adresse() }}<br> }
                            @if (etablissement.telephone()) { Tél : {{ etablissement.telephone() }}<br> }
                            @if (etablissement.email()) { {{ etablissement.email() }} }
                            <div class="bul-barcode">
                                <svg width="112" height="30" viewBox="0 0 112 30">
                                    @for (bar of barcodeLines(bul.eleveMatricule + bul.sequenceLibelle); track $index) {
                                        <rect [attr.x]="bar.x" y="0" [attr.width]="bar.w" [attr.height]="bar.dark ? 30 : 18" [attr.fill]="bar.dark ? '#111' : '#ccc'"/>
                                    }
                                </svg>
                            </div>
                        </div>
                    </div>
                    <!-- Infos élève -->
                    <div class="bul-student-band">
                        <div class="bul-photo-box">Photo<br>élève</div>
                        <div>
                            <div class="bul-student-name">{{ bul.eleveNom }} {{ bul.elevePrenom }}</div>
                            <div class="bul-student-meta">
                                Matricule : <b>{{ bul.eleveMatricule }}</b> &nbsp;|&nbsp;
                                Né(e) le : <b>{{ bul.dateNaissanceFormatee ?? '—' }} à {{ bul.lieuNaissance ?? '—' }}</b>
                            </div>
                            <div class="bul-student-meta">
                                Classe : <b>{{ bul.classeLibelle }}</b> &nbsp;|&nbsp;
                                Effectif : <b>{{ bul.effectifClasse }}</b>
                            </div>
                            <div class="bul-student-meta">
                                Sous-système : <b>{{ bul.sousSysteme }}</b> &nbsp;|&nbsp;
                                Redoublant : <b>{{ bul.redoublant ? 'Oui' : 'Non' }}</b>
                            </div>
                            <div class="bul-prof-line">Prof. Principal : —</div>
                        </div>
                        <div class="bul-student-right">
                            <b>{{ bul.redoublant ? 'Redoublant' : 'Non redoublant' }}</b>
                            <div class="bul-rang-band">Rang : <b [class]="bul.travail.rang === 1 ? 'bul-rang-1' : ''">{{ bul.travail.rang ?? '—' }}/{{ bul.effectifClasse }}</b></div>
                            <div class="bul-rang-band">Effectif : {{ bul.effectifClasse }} élève{{ bul.effectifClasse > 1 ? 's' : '' }}</div>
                        </div>
                    </div>
                    <!-- Tableau des notes -->
                    <table class="bul-table">
                        <thead>
                            <tr>
                                <th style="text-align:left;width:22%">Matières</th>
                                <th>DP</th>
                                <th>DH</th>
                                <th>Moy</th>
                                <th>Coef</th>
                                <th>Total</th>
                                <th>Rang</th>
                                <th>Moy.Cl</th>
                                <th>Min/Max</th>
                                <th style="width:14%">Appréciation</th>
                            </tr>
                        </thead>
                        <tbody>
                            @for (groupe of bul.groupes; track groupe.groupeNum; let gi = $index) {
                                @for (ligne of groupe.lignes; track ligne.matiereLibelle) {
                                    <tr>
                                        <td class="bul-td-matiere">
                                            {{ ligne.matiereLibelle }}<br>
                                            <span class="bul-td-ens">{{ ligne.enseignantNom ?? '' }}</span>
                                        </td>
                                        <td>{{ ligne.dp !== null ? ligne.dp : '—' }}</td>
                                        <td>{{ ligne.dh !== null ? ligne.dh : '—' }}</td>
                                        <td [class]="moyClass(ligne.moy)">{{ ligne.moy !== null ? ligne.moy : '—' }}</td>
                                        <td>{{ ligne.coef }}</td>
                                        <td>{{ ligne.total !== null ? ligne.total : '—' }}</td>
                                        <td [class]="ligne.rang === 1 ? 'bul-rang-1' : ''">{{ ligne.rang !== null ? ligne.rang : '—' }}</td>
                                        <td>{{ ligne.moyClasse !== null ? ligne.moyClasse : '—' }}</td>
                                        <td>{{ ligne.minClasse !== null ? ligne.minClasse : '—' }}/{{ ligne.maxClasse !== null ? ligne.maxClasse : '—' }}</td>
                                        <td>{{ ligne.appreciation ?? '—' }}</td>
                                    </tr>
                                }
                                @if (groupe.groupeNum > 0) {
                                    <tr class="bul-groupe-row" [class]="'bul-groupe-' + groupe.groupeNum">
                                        <td colspan="4">GROUPE {{ groupe.groupeNum }} — Points : {{ groupe.totalPoints }}/{{ groupe.totalPointsMax }} &nbsp; Coef : {{ groupe.totalCoef }}</td>
                                        <td colspan="6" style="text-align:right">Moyenne : {{ groupe.moyenneGroupe !== null ? groupe.moyenneGroupe : '—' }}/20,00 — {{ groupe.mention ?? '' }}</td>
                                    </tr>
                                }
                                <!-- SCOLAIRE inline entre avant-dernier et dernier groupe -->
                                @if (gi === bul.groupes.length - 2 && bul.bandeScolaire.totalCoef > 0) {
                                    <tr class="bul-scolaire-tr">
                                        <td colspan="4" style="text-align:left">SCOLAIRE (GROUPE 1 + GROUPE 2) — Points : {{ bul.bandeScolaire.totalPoints }}/{{ bul.bandeScolaire.totalPointsMax }} &nbsp; Coef : {{ bul.bandeScolaire.totalCoef }}</td>
                                        <td colspan="6" style="text-align:right">Moyenne : {{ bul.bandeScolaire.average !== null ? bul.bandeScolaire.average : '—' }}/20,00 — {{ getMention(bul.bandeScolaire.average) }}</td>
                                    </tr>
                                }
                            }
                        </tbody>
                    </table>
                    <!-- SCOLAIRE maintenant inline dans le tbody des notes -->
                    <!-- Tables TRAVAIL + DISCIPLINE -->
                    <div class="bul-bottom">
                        <div class="bul-travail">
                            <div class="bul-section-title">TRAVAIL</div>
                            <table class="bul-sumtable">
                                <thead>
                                    <tr><th>Points</th><th>Coef</th><th>Moy</th><th>Rang</th><th>Moy.Cl</th><th>Min</th><th>Max</th><th>Mention</th></tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>{{ bul.travail.totalPoints }}</td>
                                        <td>{{ bul.travail.totalCoef }}</td>
                                        <td><b>{{ bul.travail.moyenne ?? '—' }}</b></td>
                                        <td>{{ bul.travail.rang ?? '—' }}</td>
                                        <td>{{ bul.travail.moyClasse ?? '—' }}</td>
                                        <td>{{ bul.travail.minClasse ?? '—' }}</td>
                                        <td>{{ bul.travail.maxClasse ?? '—' }}</td>
                                        <td><b>{{ bul.travail.mention ?? '—' }}</b></td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <div class="bul-discipline">
                            <div class="bul-section-title">DISCIPLINE</div>
                            <table class="bul-sumtable">
                                <thead>
                                    <tr><th>Abs.Inj</th><th>Abs.Just</th><th>Retards</th><th>Avert.</th><th>Blâmes</th><th>Exclu.</th></tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>{{ bul.discipline.absencesInjustifiees || '—' }}</td>
                                        <td>{{ bul.discipline.absencesJustifiees || '—' }}</td>
                                        <td>{{ bul.discipline.retards || '—' }}</td>
                                        <td>{{ bul.discipline.avertissements || '—' }}</td>
                                        <td>{{ bul.discipline.blames || '—' }}</td>
                                        <td>{{ bul.discipline.exclusions || '—' }}</td>
                                    </tr>
                                </tbody>
                            </table>
                            <div style="font-size:7.5px;margin-top:3px;color:#555">Mention Conseil de classe : —</div>
                        </div>
                    </div>
                    <!-- ── Histogramme + signatures ── -->
                    @if (bulletinBars().length > 0) {
                    <div class="bul-evo-row">
                        <div class="bul-evo-chart">
                            <svg viewBox="0 0 190 85" width="190" height="85">
                                <text transform="translate(8,42) rotate(-90)" text-anchor="middle" font-size="7" font-family="Arial,sans-serif" fill="#333">Moy</text>
                                @for (tick of barAxisTicks(); track tick.label) {
                                    <line x1="22" [attr.y1]="tick.y" x2="180" [attr.y2]="tick.y" stroke="#bbb" stroke-width="0.5" [attr.stroke-dasharray]="tick.dashed ? '2,2' : '0'"/>
                                    <text x="20" [attr.y]="tick.y + 3" text-anchor="end" font-size="6" font-family="Arial,sans-serif" fill="#444">{{ tick.label }}</text>
                                }
                                <line x1="22" y1="10" x2="22" y2="70" stroke="#333" stroke-width="0.8"/>
                                <line x1="22" y1="70" x2="180" y2="70" stroke="#333" stroke-width="0.8"/>
                                @for (bar of bulletinBars(); track bar.xLabel) {
                                    <rect [attr.x]="bar.x" [attr.y]="bar.y" [attr.width]="bar.w" [attr.height]="bar.h" fill="#1E7A3C"/>
                                    <text [attr.x]="bar.cx" [attr.y]="bar.y - 2" text-anchor="middle" font-size="7" font-weight="bold" font-family="Arial,sans-serif" fill="#222">{{ bar.valueLabel }}</text>
                                    <text [attr.x]="bar.cx" y="79" text-anchor="middle" font-size="6" font-family="Arial,sans-serif" fill="#444">{{ bar.xLabel }}</text>
                                }
                                <text x="101" y="85" text-anchor="middle" font-size="7" font-family="Arial,sans-serif" fill="#333">Séquence</text>
                            </svg>
                        </div>
                        <div class="bul-evo-sigs">
                            <div class="bul-evo-sig"><div class="bul-evo-sig-title">Visa des parents</div></div>
                            <div class="bul-evo-sig">
                                <div class="bul-evo-sig-title">LE(LA) TITULAIRE</div>
                                <div class="bul-evo-sig-name">M./Mme _______________</div>
                            </div>
                            <div class="bul-evo-sig">
                                <div class="bul-evo-sig-title">PRÉFET DES ÉTUDES</div>
                                <div class="bul-evo-sig-name">M./Mme _______________</div>
                            </div>
                        </div>
                    </div>
                    }
                    <div class="bul-stamp-row">
                        <div class="bul-stamp">{{ bul.etablissementNom }}<br>CACHET<br>OFFICIEL</div>
                    </div>
                </div>
                }

                <!-- ══ BULLETIN ANGLOPHONE (REPORT CARD) ══ -->
                @if (bul.sousSysteme === 'ANGLOPHONE') {
                <div class="bul-wrap bul-ang">
                    <!-- Header -->
                    <div class="bul-header">
                        <div>
                            <div style="font-size:9px;line-height:1.5">
                                REPUBLIC OF CAMEROON<br>
                                Peace – Work – Fatherland<br>
                                Ministry of Secondary Education
                            </div>
                        </div>
                        <div class="bul-title-col">
                            @if (etablissement.logoUrl()) {
                                <img [src]="etablissement.logoUrl()" alt="Logo" style="width:58px;height:58px;border-radius:50%;object-fit:cover;">
                            } @else {
                                <div style="width:58px;height:58px;border-radius:50%;background:#e8e8e8;border:1px solid #bbb;display:flex;align-items:center;justify-content:center;font-size:7px;color:#888;text-align:center">Logo</div>
                            }
                            <div class="bul-stars">★ ★ ★</div>
                            <div class="bul-title">REPORT CARD — {{ bul.sequenceLibelle | uppercase }}</div>
                            <div class="bul-annee">School Year {{ bul.anneeScolaire }} &bull; Period: Trimester {{ seqNumToTri(bul.sequenceLibelle) }}</div>
                        </div>
                        <div class="bul-contact-right">
                            <b>{{ bul.etablissementNom }}</b>
                            @if (etablissement.adresse()) { {{ etablissement.adresse() }}<br> }
                            @if (etablissement.telephone()) { Tel: {{ etablissement.telephone() }}<br> }
                            @if (etablissement.email()) { {{ etablissement.email() }} }
                            <div class="bul-barcode">
                                <svg width="112" height="30" viewBox="0 0 112 30">
                                    @for (bar of barcodeLines(bul.eleveMatricule + bul.sequenceLibelle); track $index) {
                                        <rect [attr.x]="bar.x" y="0" [attr.width]="bar.w" [attr.height]="bar.dark ? 30 : 18" [attr.fill]="bar.dark ? '#111' : '#ccc'"/>
                                    }
                                </svg>
                            </div>
                        </div>
                    </div>
                    <!-- Student info -->
                    <div class="bul-student-band">
                        <div class="bul-photo-box">Photo<br>pupil</div>
                        <div>
                            <div class="bul-student-name">{{ bul.eleveNom }} {{ bul.elevePrenom }}</div>
                            <div class="bul-student-meta">
                                Reg. No: <b>{{ bul.eleveMatricule }}</b> &nbsp;|&nbsp;
                                Born: <b>{{ bul.dateNaissanceFormatee ?? '—' }} at {{ bul.lieuNaissance ?? '—' }}</b>
                            </div>
                            <div class="bul-student-meta">
                                Class: <b>{{ bul.classeLibelle }}</b> &nbsp;|&nbsp;
                                Roll: <b>{{ bul.effectifClasse }}</b>
                            </div>
                            <div class="bul-student-meta">
                                Sub-system: <b>{{ bul.sousSysteme }}</b> &nbsp;|&nbsp;
                                Repeater: <b>{{ bul.redoublant ? 'Yes' : 'No' }}</b>
                            </div>
                            <div class="bul-prof-line">Class Teacher: —</div>
                        </div>
                        <div class="bul-student-right">
                            <b>{{ bul.redoublant ? 'Repeater' : 'Not a repeater' }}</b>
                            <div class="bul-rang-band">Rank: <b [class]="bul.travail.rang === 1 ? 'bul-rang-1' : ''">{{ bul.travail.rang ?? '—' }}/{{ bul.effectifClasse }}</b></div>
                            <div class="bul-rang-band">Roll: {{ bul.effectifClasse }} pupil{{ bul.effectifClasse > 1 ? 's' : '' }}</div>
                        </div>
                    </div>
                    <!-- Marks table (flat — no groups in anglophone) -->
                    <table class="bul-table">
                        <thead>
                            <tr>
                                <th style="text-align:left;width:26%">Subject</th>
                                <th>Mark /20</th>
                                <th>Coef</th>
                                <th>Total</th>
                                <th>Rank</th>
                                <th>C.Avg</th>
                                <th>Min/Max</th>
                                <th style="width:10%">Remark</th>
                            </tr>
                        </thead>
                        <tbody>
                            @for (ligne of allLignes(bul); track ligne.matiereLibelle) {
                                <tr>
                                    <td class="bul-td-matiere">
                                        {{ ligne.matiereLibelle }}<br>
                                        <span class="bul-td-ens">{{ ligne.enseignantNom ?? '' }}</span>
                                    </td>
                                    <td [class]="moyClass(ligne.moy)">{{ ligne.moy !== null ? ligne.moy : '—' }}</td>
                                    <td>{{ ligne.coef }}</td>
                                    <td>{{ ligne.total !== null ? ligne.total : '—' }}</td>
                                    <td [class]="ligne.rang === 1 ? 'bul-rang-1' : ''">{{ ligne.rang !== null ? ligne.rang : '—' }}</td>
                                    <td>{{ ligne.moyClasse !== null ? ligne.moyClasse : '—' }}</td>
                                    <td>{{ ligne.minClasse !== null ? ligne.minClasse : '—' }}/{{ ligne.maxClasse !== null ? ligne.maxClasse : '—' }}</td>
                                    <td><span [class]="'bul-ang-grade ' + gradeAng(ligne.moy)">{{ gradeAng(ligne.moy) }}</span></td>
                                </tr>
                            }
                        </tbody>
                    </table>
                    <!-- WORK + CONDUCT -->
                    <div class="bul-bottom">
                        <div class="bul-travail">
                            <div class="bul-section-title">WORK</div>
                            <table class="bul-sumtable">
                                <thead>
                                    <tr><th>Points</th><th>Coef</th><th>Average</th><th>Rank</th><th>C.Avg</th><th>Min</th><th>Max</th><th>Grade</th></tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>{{ bul.travail.totalPoints }}</td>
                                        <td>{{ bul.travail.totalCoef }}</td>
                                        <td><b>{{ bul.travail.moyenne ?? '—' }}</b></td>
                                        <td>{{ bul.travail.rang ?? '—' }}</td>
                                        <td>{{ bul.travail.moyClasse ?? '—' }}</td>
                                        <td>{{ bul.travail.minClasse ?? '—' }}</td>
                                        <td>{{ bul.travail.maxClasse ?? '—' }}</td>
                                        <td><b><span [class]="'bul-ang-grade ' + gradeAng(bul.travail.moyenne)">{{ gradeAng(bul.travail.moyenne) }}</span></b></td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <div class="bul-discipline">
                            <div class="bul-section-title">CONDUCT</div>
                            <table class="bul-sumtable">
                                <thead>
                                    <tr><th>Unexc.Abs</th><th>Exc.Abs</th><th>Latenesses</th><th>Warnings</th><th>Blames</th><th>Excl.</th></tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>{{ bul.discipline.absencesInjustifiees || '—' }}</td>
                                        <td>{{ bul.discipline.absencesJustifiees || '—' }}</td>
                                        <td>{{ bul.discipline.retards || '—' }}</td>
                                        <td>{{ bul.discipline.avertissements || '—' }}</td>
                                        <td>{{ bul.discipline.blames || '—' }}</td>
                                        <td>{{ bul.discipline.exclusions || '—' }}</td>
                                    </tr>
                                </tbody>
                            </table>
                            <div style="font-size:7.5px;margin-top:3px;color:#555">Class council note: —</div>
                        </div>
                    </div>
                    <!-- ── Grade evolution chart + signatures ── -->
                    @if (bulletinBars().length > 0) {
                    <div class="bul-evo-row">
                        <div class="bul-evo-chart">
                            <svg viewBox="0 0 190 85" width="190" height="85">
                                <text transform="translate(8,42) rotate(-90)" text-anchor="middle" font-size="7" font-family="Arial,sans-serif" fill="#333">Avg</text>
                                @for (tick of barAxisTicks(); track tick.label) {
                                    <line x1="22" [attr.y1]="tick.y" x2="180" [attr.y2]="tick.y" stroke="#bbb" stroke-width="0.5" [attr.stroke-dasharray]="tick.dashed ? '2,2' : '0'"/>
                                    <text x="20" [attr.y]="tick.y + 3" text-anchor="end" font-size="6" font-family="Arial,sans-serif" fill="#444">{{ tick.label }}</text>
                                }
                                <line x1="22" y1="10" x2="22" y2="70" stroke="#333" stroke-width="0.8"/>
                                <line x1="22" y1="70" x2="180" y2="70" stroke="#333" stroke-width="0.8"/>
                                @for (bar of bulletinBars(); track bar.xLabel) {
                                    <rect [attr.x]="bar.x" [attr.y]="bar.y" [attr.width]="bar.w" [attr.height]="bar.h" fill="#1E7A3C"/>
                                    <text [attr.x]="bar.cx" [attr.y]="bar.y - 2" text-anchor="middle" font-size="7" font-weight="bold" font-family="Arial,sans-serif" fill="#222">{{ bar.valueLabel }}</text>
                                    <text [attr.x]="bar.cx" y="79" text-anchor="middle" font-size="6" font-family="Arial,sans-serif" fill="#444">{{ bar.xLabel }}</text>
                                }
                                <text x="101" y="85" text-anchor="middle" font-size="7" font-family="Arial,sans-serif" fill="#333">Sequence</text>
                            </svg>
                        </div>
                        <div class="bul-evo-sigs">
                            <div class="bul-evo-sig"><div class="bul-evo-sig-title">Parent's signature</div></div>
                            <div class="bul-evo-sig">
                                <div class="bul-evo-sig-title">CLASS TEACHER</div>
                                <div class="bul-evo-sig-name">Mr./Mrs. _______________</div>
                            </div>
                            <div class="bul-evo-sig">
                                <div class="bul-evo-sig-title">ACADEMIC PREFECT</div>
                                <div class="bul-evo-sig-name">Mr./Mrs. _______________</div>
                            </div>
                        </div>
                    </div>
                    }
                    <div class="bul-stamp-row">
                        <div class="bul-stamp">{{ bul.etablissementNom }}<br>OFFICIAL<br>STAMP</div>
                    </div>
                </div>
                }
            }

        }

        <!-- ════════════════ MODE TRIMESTRE ════════════════ -->
        @if (mode() === 'trimestre') {

            <!-- Étape 1 : Trimestre -->
            <div class="bl-step" [class.bl-step--done]="selectedTrimestreId()">
                <div class="bl-step-header">
                    <span class="bl-step-num">1</span>
                    <span class="bl-step-label">{{ t('resultats.bulletins.etape1Trimestre') }}</span>
                </div>
                <p-select
                    [ngModel]="selectedTrimestreId()"
                    (ngModelChange)="onTrimestreChange($event)"
                    [options]="trimestreOptions()"
                    optionLabel="label" optionValue="value"
                    [showClear]="true"
                    [placeholder]="t('resultats.bulletins.choisirTrimestre')"
                    [loading]="loadingTrimestres()"
                    style="min-width:280px">
                </p-select>
            </div>

            <!-- Étape 2 : Élève (trimestre) -->
            <div class="bl-step">
                <div class="bl-step-header">
                    <span class="bl-step-num">2</span>
                    <span class="bl-step-label">{{ t('resultats.bulletins.etape2') }}</span>
                </div>
                @if (!selectedEleve()) {
                    <div class="bl-search-wrap">
                        <input pInputText class="bl-search-input"
                            [(ngModel)]="searchQuery"
                            [disabled]="!selectedTrimestreId()"
                            [placeholder]="selectedTrimestreId()
                                ? t('resultats.bulletins.recherchePlaceholder')
                                : t('resultats.bulletins.rechercheDisableeTrimestre')"
                            (ngModelChange)="onSearchChange()">
                    </div>
                    @if (searchQuery.length > 0 && searchQuery.length < 2) {
                        <small style="color:var(--color-text-muted);margin-top:4px;display:block;font-size:12px">
                            {{ t('resultats.bulletins.miniCaracteres') }}
                        </small>
                    }
                    @if (searchLoading()) {
                        <div class="bl-results">
                            @for (i of [1,2,3]; track i) {
                                <div class="bl-result-row">
                                    <p-skeleton width="200px" height="14px"></p-skeleton>
                                    <p-skeleton width="80px" height="14px"></p-skeleton>
                                </div>
                            }
                        </div>
                    } @else if (eleveResults().length > 0) {
                        <div class="bl-results">
                            @for (eleve of eleveResults(); track eleve.id) {
                                <div class="bl-result-row" (click)="selectEleve(eleve)">
                                    <span>{{ eleve.prenom }} {{ eleve.nom }} — {{ eleve.classeLibelle }}</span>
                                    <span class="bl-matricule">{{ eleve.matricule }}</span>
                                </div>
                            }
                        </div>
                    }
                } @else {
                    <div class="bl-selected-banner">
                        <span>{{ selectedEleve()!.prenom }} {{ selectedEleve()!.nom }} — {{ selectedEleve()!.classeLibelle }}</span>
                        <p-button [label]="t('resultats.bulletins.changerEleve')"
                            icon="pi pi-times" severity="secondary" size="small"
                            (onClick)="clearEleve()">
                        </p-button>
                    </div>
                }
            </div>

            <!-- Graphique évolution -->
            @if (selectedEleve()) {
                <ng-container *ngTemplateOutlet="chartEvolution"></ng-container>
            }

            <!-- Moyennes trimestre -->
            @if (loadMoyTriError()) {
                <p-message severity="error" [text]="t('resultats.bulletins.erreurMoyennesTrimestre')"></p-message>
            }
            @if (loadingMoyTri()) {
                <p-skeleton height="200px" borderRadius="8px"></p-skeleton>
            }
            @if (moyennesTrimestre(); as moy) {
                <div class="bl-moy-section">
                    <div class="bl-moy-title">
                        <i class="pi pi-chart-bar" style="color:var(--color-primary)"></i>
                        {{ t('resultats.bulletins.titreMoyennes') }}
                        &nbsp;<span style="font-weight:400;color:var(--color-text-muted);font-size:12px">
                            — {{ moy.trimestreLibelle }} {{ moy.anneeScolaire }}
                        </span>
                    </div>
                    <div class="bl-table-wrap">
                        <table>
                            <thead>
                                <tr>
                                    <th>{{ t('resultats.bulletins.colMatiere') }}</th>
                                    <th>{{ moy.sequenceS1Libelle ?? t('resultats.bulletins.colNoteS1') }}</th>
                                    <th>{{ moy.sequenceS2Libelle ?? t('resultats.bulletins.colNoteS2') }}</th>
                                    <th>{{ t('resultats.bulletins.colMoyTrimestre') }}</th>
                                    <th>{{ t('resultats.bulletins.colCoefficient') }}</th>
                                </tr>
                            </thead>
                            <tbody>
                                @for (d of moy.details; track d.matiereId) {
                                    <tr>
                                        <td>{{ d.matiereLibelle }}</td>
                                        <td>{{ d.noteS1 !== null ? d.noteS1 : '—' }}</td>
                                        <td>{{ d.noteS2 !== null ? d.noteS2 : '—' }}</td>
                                        <td class="td-moy-tri">{{ d.noteTrimestre !== null ? d.noteTrimestre : '—' }}</td>
                                        <td>{{ d.coefficient }}</td>
                                    </tr>
                                }
                            </tbody>
                        </table>
                        <div class="bl-moy-generale">
                            <span>{{ t('resultats.bulletins.moyenneGenerale') }}</span>
                            <span class="bl-moy-val">{{ moy.moyenneGenerale !== null ? moy.moyenneGenerale : '—' }}</span>
                        </div>
                    </div>
                    @if (downloadErrorTri()) {
                        <p-message severity="error" [text]="downloadErrorTri()!" class="mb-3 block"></p-message>
                    }
                    <div class="bl-actions">
                        <p-button
                            [label]="t('resultats.bulletins.telechargerPdfTrimestre')"
                            icon="pi pi-download"
                            [loading]="downloadingPdfTri()"
                            [disabled]="downloadingPdfTri()"
                            (onClick)="downloadPdfTrimestre()">
                        </p-button>
                    </div>
                </div>
            }

        }

        <!-- ════════════ TEMPLATE : graphique évolution ════════════ -->
        <ng-template #chartEvolution>
            <div class="bl-chart-card">
                <div class="bl-chart-title">
                    <i class="pi pi-chart-line" style="color:var(--color-primary)"></i>
                    {{ t('resultats.bulletins.evolutionTitre') }}
                    <span class="bl-chart-name">— {{ selectedEleve()!.prenom }} {{ selectedEleve()!.nom }}</span>
                </div>

                @if (evolutionLoading()) {
                    <p-skeleton height="220px" borderRadius="6px"></p-skeleton>
                } @else if (evolutionData().length === 0) {
                    <div class="bl-chart-empty">
                        <i class="pi pi-info-circle" style="font-size:1.4rem;margin-bottom:8px;display:block"></i>
                        {{ t('resultats.bulletins.evolutionVide') }}
                    </div>
                } @else {
                    <!-- SVG chart 600×220 -->
                    <div class="bl-chart-wrap">
                        <svg viewBox="0 0 600 220" class="bl-chart-svg" role="img"
                             [attr.aria-label]="t('resultats.bulletins.evolutionTitre')">

                            <!-- ─ grille horizontale Y : 0,5,10,15,20 ─ -->
                            <line x1="48" y1="176" x2="580" y2="176" class="chart-grid"/>
                            <text x="44" y="176" class="chart-y-lbl">0</text>
                            <line x1="48" y1="140" x2="580" y2="140" class="chart-grid"/>
                            <text x="44" y="140" class="chart-y-lbl">5</text>
                            <!-- moyenne de référence 10 -->
                            <line x1="48" y1="104" x2="580" y2="104" class="chart-mean"/>
                            <text x="44" y="104" class="chart-y-lbl chart-y-lbl--10">10</text>
                            <line x1="48" y1="68" x2="580" y2="68" class="chart-grid"/>
                            <text x="44" y="68" class="chart-y-lbl">15</text>
                            <line x1="48" y1="32" x2="580" y2="32" class="chart-grid"/>
                            <text x="44" y="32" class="chart-y-lbl">20</text>

                            <!-- ─ aire remplie ─ -->
                            @if (chartAreaPath()) {
                                <path [attr.d]="chartAreaPath()" class="chart-area"/>
                            }

                            <!-- ─ ligne ─ -->
                            @if (chartLinePath()) {
                                <path [attr.d]="chartLinePath()" class="chart-line"/>
                            }

                            <!-- ─ points, labels valeur, labels X ─ -->
                            @for (pt of chartPoints(); track pt.sequenceId; let i = $index) {
                                <!-- label valeur au-dessus -->
                                @if (pt.moyenne !== null) {
                                    <text [attr.x]="pt.x" [attr.y]="pt.y - 10" class="chart-pt-label">
                                        {{ pt.labelMoy }}
                                    </text>
                                }
                                <!-- cercle -->
                                <circle
                                    [attr.cx]="pt.x"
                                    [attr.cy]="pt.y"
                                    [attr.r]="hoveredPt() === i ? 8 : 5"
                                    [class]="pt.moyenne !== null ? 'chart-dot' : 'chart-dot-null'"
                                    (mouseenter)="hoveredPt.set(i)"
                                    (mouseleave)="hoveredPt.set(null)">
                                </circle>
                                <!-- label séquence en bas -->
                                <text [attr.x]="pt.x" [attr.y]="184" class="chart-x-lbl">
                                    {{ pt.xLabel }}
                                </text>
                            }

                            <!-- ─ tooltip hover ─ -->
                            @if (hoveredPt() !== null) {
                                @let hi = hoveredPt()!;
                                @let hpt = chartPoints()[hi];
                                @if (hpt) {
                                    @let tipX = hpt.x > 430 ? hpt.x - 148 : hpt.x + 10;
                                    @let tipY = hpt.y > 80 ? hpt.y - 76 : hpt.y + 14;
                                    <g class="chart-tooltip" style="pointer-events:none">
                                        <rect [attr.x]="tipX" [attr.y]="tipY"
                                            width="138" height="66" rx="6" class="chart-tip-bg"/>
                                        <text [attr.x]="tipX + 8" [attr.y]="tipY + 16" class="chart-tip-seq">
                                            {{ hpt.trimestreLibelle }}
                                        </text>
                                        <text [attr.x]="tipX + 8" [attr.y]="tipY + 32" class="chart-tip-moy">
                                            {{ hpt.labelMoy }} / 20
                                        </text>
                                        @if (hpt.rang !== null) {
                                            <text [attr.x]="tipX + 8" [attr.y]="tipY + 50" class="chart-tip-rank">
                                                {{ hpt.sequenceLibelle }} · Rang {{ hpt.rang }}/{{ hpt.effectif }}
                                            </text>
                                        } @else {
                                            <text [attr.x]="tipX + 8" [attr.y]="tipY + 50" class="chart-tip-rank">
                                                {{ hpt.sequenceLibelle }}
                                            </text>
                                        }
                                    </g>
                                }
                            }

                        </svg>
                    </div>

                    <!-- ─ légende ─ -->
                    <div class="bl-chart-legend">
                        <span class="bl-chart-legend-item">
                            <svg width="22" height="12" class="bl-chart-legend-svg">
                                <line x1="0" y1="6" x2="22" y2="6" class="chart-line" style="stroke-width:2.5"/>
                                <circle cx="11" cy="6" r="4" class="chart-dot"/>
                            </svg>
                            Moyenne séquence
                        </span>
                        <span class="bl-chart-legend-item">
                            <svg width="22" height="12" class="bl-chart-legend-svg">
                                <line x1="0" y1="6" x2="22" y2="6" class="chart-mean"/>
                            </svg>
                            Seuil 10/20
                        </span>
                    </div>
                }
            </div>
        </ng-template>

    </ng-container>
    `
})
export class Bulletins implements OnInit {
    private eleveService       = inject(EleveService);
    private paramService       = inject(ParametrageService);
    private resultatsService   = inject(ResultatsService);
    readonly etablissement     = inject(EtablissementService);

    searchQuery = '';

    // ── Mode ──
    readonly mode = signal<Mode>('sequence');

    // ── Séquence mode ──
    readonly selectedSequenceId  = signal<string | null>(null);
    readonly sequenceOptions     = signal<Opt[]>([]);
    readonly loadingSequences    = signal(false);
    readonly moyennes            = signal<MoyennesResponse | null>(null);
    readonly bulletin            = signal<BulletinSequenceDto | null>(null);
    readonly loadingMoy          = signal(false);
    readonly loadMoyError        = signal(false);
    readonly downloadingPdf      = signal(false);
    readonly downloadError       = signal<string | null>(null);

    // ── Trimestre mode ──
    readonly selectedTrimestreId = signal<string | null>(null);
    readonly trimestreOptions    = signal<Opt[]>([]);
    readonly loadingTrimestres   = signal(false);
    readonly moyennesTrimestre   = signal<MoyenneTrimestreResponse | null>(null);
    readonly loadingMoyTri       = signal(false);
    readonly loadMoyTriError     = signal(false);
    readonly downloadingPdfTri   = signal(false);
    readonly downloadErrorTri    = signal<string | null>(null);

    // ── Shared (élève search) ──
    readonly eleveResults        = signal<EleveResponse[]>([]);
    readonly searchLoading       = signal(false);
    readonly selectedEleve       = signal<EleveResponse | null>(null);

    // ── Graphique évolution (N°10) ──
    readonly evolutionData       = signal<EvolutionPointDto[]>([]);
    readonly evolutionLoading    = signal(false);
    readonly hoveredPt           = signal<number | null>(null);

    private allSequences: SequenceResponse[] = [];
    private searchTimer: ReturnType<typeof setTimeout> | null = null;

    ngOnInit(): void {
        this.loadingSequences.set(true);
        this.paramService.getSequences(0, 200).subscribe({
            next: res => {
                this.allSequences = res.content;
                this.sequenceOptions.set(res.content.map(s => ({ label: s.libelle, value: s.id })));
                this.loadingSequences.set(false);
            },
            error: () => this.loadingSequences.set(false)
        });

        this.loadingTrimestres.set(true);
        this.paramService.getTrimestres(0, 100, 'dateDebut,asc').subscribe({
            next: res => {
                this.trimestreOptions.set(
                    res.content.map((t: TrimestreResponse) => ({
                        label: `${t.libelle} — ${t.anneeScolaire}`,
                        value: t.id
                    }))
                );
                this.loadingTrimestres.set(false);
            },
            error: () => this.loadingTrimestres.set(false)
        });
    }

    setMode(m: Mode): void {
        if (this.mode() === m) return;
        this.mode.set(m);
        this.selectedEleve.set(null);
        this.moyennes.set(null);
        this.bulletin.set(null);
        this.moyennesTrimestre.set(null);
        this.selectedSequenceId.set(null);
        this.selectedTrimestreId.set(null);
        this.searchQuery = '';
        this.eleveResults.set([]);
        this.loadMoyError.set(false);
        this.loadMoyTriError.set(false);
        this.downloadError.set(null);
        this.downloadErrorTri.set(null);
        this.evolutionData.set([]);
        this.hoveredPt.set(null);
    }

    onSequenceChange(id: string | null): void {
        this.selectedSequenceId.set(id);
        const eleve = this.selectedEleve();
        if (eleve && id) {
            this.loadMoyennesSeq(eleve, id);
        } else {
            this.moyennes.set(null);
        }
    }

    onTrimestreChange(id: string | null): void {
        this.selectedTrimestreId.set(id);
        const eleve = this.selectedEleve();
        if (eleve && id) {
            this.loadMoyennesTri(eleve, id);
        } else {
            this.moyennesTrimestre.set(null);
        }
    }

    onSearchChange(): void {
        if (this.searchTimer) clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => this.searchEleves(), 350);
    }

    private searchEleves(): void {
        const q = this.searchQuery.trim();
        if (q.length < 2) { this.eleveResults.set([]); return; }
        const isMatricule = /^[A-Z]{1,4}-\d{4}-|^\d{4}[GF]/i.test(q);
        const params = isMatricule ? { matricule: q } : { nom: q };
        this.searchLoading.set(true);
        this.eleveService.rechercher(params, 0, 10).subscribe({
            next: res => { this.eleveResults.set(res.content); this.searchLoading.set(false); },
            error: () => this.searchLoading.set(false)
        });
    }

    selectEleve(eleve: EleveResponse): void {
        if (this.mode() === 'sequence') {
            if (!this.selectedSequenceId()) return;
            this.selectedEleve.set(eleve);
            this.eleveResults.set([]);
            this.loadMoyennesSeq(eleve, this.selectedSequenceId()!);
        } else {
            if (!this.selectedTrimestreId()) return;
            this.selectedEleve.set(eleve);
            this.eleveResults.set([]);
            this.loadMoyennesTri(eleve, this.selectedTrimestreId()!);
        }
        this.loadEvolution(eleve.id);
    }

    clearEleve(): void {
        this.selectedEleve.set(null);
        this.moyennes.set(null);
        this.bulletin.set(null);
        this.moyennesTrimestre.set(null);
        this.loadMoyError.set(false);
        this.loadMoyTriError.set(false);
        this.searchQuery = '';
        this.eleveResults.set([]);
        this.evolutionData.set([]);
        this.hoveredPt.set(null);
    }

    private loadMoyennesSeq(eleve: EleveResponse, sequenceId: string): void {
        this.loadingMoy.set(true);
        this.loadMoyError.set(false);
        this.bulletin.set(null);
        this.resultatsService.getBulletinSequence(eleve.id, sequenceId).subscribe({
            next: bul => { this.bulletin.set(bul); this.loadingMoy.set(false); },
            error: () => { this.loadMoyError.set(true); this.loadingMoy.set(false); }
        });
    }

    onPrint(): void { window.print(); }

    gradeAng(moy: number | null): string {
        if (moy === null) return '—';
        if (moy >= 16) return 'A';
        if (moy >= 13) return 'B';
        if (moy >= 10) return 'C';
        if (moy >= 7)  return 'D';
        return 'E';
    }

    allLignes(bul: BulletinSequenceDto): BulletinLigneDto[] {
        return bul.groupes.flatMap(g => g.lignes);
    }

    private loadMoyennesTri(eleve: EleveResponse, trimestreId: string): void {
        this.loadingMoyTri.set(true);
        this.loadMoyTriError.set(false);
        this.moyennesTrimestre.set(null);
        this.resultatsService.getMoyennesTrimestre(eleve.id, trimestreId).subscribe({
            next: moy => { this.moyennesTrimestre.set(moy); this.loadingMoyTri.set(false); },
            error: () => { this.loadMoyTriError.set(true); this.loadingMoyTri.set(false); }
        });
    }

    contribution(note: number | null, coeff: number): string {
        return note !== null ? (note * coeff).toFixed(2) : '—';
    }

    // ── Graphique évolution ───────────────────────────────────────────────────

    private loadEvolution(eleveId: string): void {
        this.evolutionData.set([]);
        this.hoveredPt.set(null);
        this.evolutionLoading.set(true);
        this.resultatsService.getEvolutionMoyenne(eleveId).subscribe({
            next:  data => { this.evolutionData.set(data); this.evolutionLoading.set(false); },
            error: ()   => this.evolutionLoading.set(false)
        });
    }

    // Coordonnées SVG de chaque point (viewBox 600×220, PAD L48 R20 T32 B44)
    chartPoints(): Array<{
        sequenceId: string; sequenceLibelle: string; trimestreLibelle: string;
        moyenne: number | null; rang: number | null; effectif: number | null;
        x: number; y: number; labelMoy: string; xLabel: string;
    }> {
        const pts = this.evolutionData();
        if (!pts.length) return [];
        const PAD_L = 48, PAD_T = 32, usableW = 532, usableH = 144, baseY = 176;
        return pts.map((pt, i) => ({
            sequenceId:      pt.sequenceId,
            sequenceLibelle: pt.sequenceLibelle,
            trimestreLibelle: pt.trimestreLibelle,
            moyenne:  pt.moyenne,
            rang:     pt.rang,
            effectif: pt.effectif,
            x: PAD_L + (pts.length === 1 ? usableW / 2 : (usableW / (pts.length - 1)) * i),
            y: pt.moyenne !== null ? PAD_T + usableH * (1 - pt.moyenne / 20) : baseY,
            labelMoy: pt.moyenne !== null ? pt.moyenne.toFixed(2) : '—',
            xLabel:   pt.sequenceLibelle.replace(/[Ss]é?quence\s+/i, 'Séq. ')
        }));
    }

    chartLinePath(): string {
        const pts = this.chartPoints().filter(p => p.moyenne !== null);
        if (pts.length < 2) return '';
        return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    }

    chartAreaPath(): string {
        const pts = this.chartPoints().filter(p => p.moyenne !== null);
        if (pts.length < 2) return '';
        const baseY = 176;
        const line  = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
        return `${line} L${pts[pts.length - 1].x.toFixed(1)},${baseY} L${pts[0].x.toFixed(1)},${baseY} Z`;
    }

    trimestreFromSeq(seqLib: string): string {
        const n = parseInt((seqLib.match(/\d+/) ?? ['1'])[0], 10);
        return `Trimestre ${Math.ceil(n / 2)}`;
    }

    seqNumToTri(seqLib: string): number {
        return Math.ceil(parseInt((seqLib.match(/\d+/) ?? ['1'])[0], 10) / 2);
    }

    getMention(avg: number | null): string {
        if (avg === null) return '—';
        if (avg >= 16) return 'EXCELLENT';
        if (avg >= 14) return 'TRÈS BIEN';
        if (avg >= 12) return 'BIEN';
        if (avg >= 10) return 'ASSEZ BIEN';
        return 'INSUFFISANT';
    }

    moyClass(moy: number | null): string {
        if (moy === null) return '';
        if (moy >= 14) return 'bul-moy-hi';
        if (moy >= 10) return 'bul-moy-mid';
        return 'bul-moy-lo';
    }

    barcodeLines(text: string): Array<{x: number; w: number; dark: boolean}> {
        const bits = Array.from(text || 'X').flatMap(c => {
            const v = c.charCodeAt(0);
            return [1, (v>>6)&1, (v>>5)&1, (v>>4)&1, (v>>3)&1, (v>>2)&1, (v>>1)&1, v&1, 0];
        }).slice(0, 55);
        return bits.map((b, i) => ({ x: i * 2, w: b ? 1.5 : 0.5, dark: b === 1 }));
    }

    // Echelle minimale intelligente pour l'histogramme (arrondie au 5 inférieur)
    private barChartMin(): number {
        const pts = this.evolutionData().filter(p => p.moyenne !== null);
        if (!pts.length) return 0;
        const minV = Math.min(...pts.map(p => p.moyenne as number));
        return Math.max(0, Math.floor(minV / 5) * 5);
    }

    // Lignes de grille et labels de l'axe Y (dynamiques selon l'echelle)
    barAxisTicks(): Array<{y: number; label: string; dashed: boolean}> {
        const areaBottom = 70, areaH = 60;
        const scaleMin = this.barChartMin();
        const range = 20 - scaleMin;
        const step = range <= 10 ? 2 : 5;
        const result: Array<{y: number; label: string; dashed: boolean}> = [];
        for (let v = scaleMin; v <= 20; v += step) {
            const y = Math.round(areaBottom - (v - scaleMin) / range * areaH);
            result.push({ y, label: String(v), dashed: v > scaleMin });
        }
        return result;
    }

    // Barres de l'histogramme intégré au bulletin (viewBox 190×85, inner [22-180]×[10-70])
    bulletinBars(): Array<{x: number; y: number; w: number; h: number; cx: number; valueLabel: string; xLabel: string}> {
        const pts = this.evolutionData().filter(p => p.moyenne !== null);
        if (!pts.length) return [];
        const n = pts.length;
        const areaLeft = 22, areaRight = 180, areaBottom = 70, areaH = 60;
        const areaW = areaRight - areaLeft;
        const scaleMin = this.barChartMin();
        const range = 20 - scaleMin;
        const spacing = areaW / n;
        const barW = Math.min(spacing * 0.6, 30);
        return pts.map((pt, i) => {
            const h = Math.max(((pt.moyenne! - scaleMin) / range) * areaH, 2);
            const x = areaLeft + i * spacing + (spacing - barW) / 2;
            return { x: +x.toFixed(1), y: +(areaBottom - h).toFixed(1), w: +barW.toFixed(1), h: +h.toFixed(1),
                cx: +(x + barW / 2).toFixed(1),
                valueLabel: pt.moyenne!.toFixed(2),
                xLabel: pt.sequenceLibelle.replace(/[Ss]é?quence\s+/i, '') };
        });
    }

    downloadPdf(): void {
        const eleve = this.selectedEleve();
        const seqId = this.selectedSequenceId();
        if (!eleve || !seqId) return;
        const seqLibelle = this.allSequences.find(s => s.id === seqId)?.libelle ?? seqId;
        this.downloadingPdf.set(true);
        this.downloadError.set(null);
        this.resultatsService.getBulletinPdf(eleve.id, seqId).subscribe({
            next: blob => {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `bulletin_${eleve.matricule}_${seqLibelle}.pdf`;
                a.click();
                URL.revokeObjectURL(url);
                this.downloadingPdf.set(false);
            },
            error: err => {
                this.downloadingPdf.set(false);
                const msg = err?.error?.message;
                this.downloadError.set(typeof msg === 'string' ? msg : 'Impossible de télécharger le bulletin PDF. Veuillez réessayer.');
            }
        });
    }

    downloadPdfTrimestre(): void {
        const eleve = this.selectedEleve();
        const triId = this.selectedTrimestreId();
        const moy   = this.moyennesTrimestre();
        if (!eleve || !triId) return;
        const triLibelle = moy?.trimestreLibelle ?? triId;
        this.downloadingPdfTri.set(true);
        this.downloadErrorTri.set(null);
        this.resultatsService.getBulletinTrimestrePdf(eleve.id, triId).subscribe({
            next: blob => {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `bulletin_trimestre_${eleve.matricule}_${triLibelle}.pdf`;
                a.click();
                URL.revokeObjectURL(url);
                this.downloadingPdfTri.set(false);
            },
            error: err => {
                this.downloadingPdfTri.set(false);
                const msg = err?.error?.message;
                this.downloadErrorTri.set(typeof msg === 'string' ? msg : 'Impossible de télécharger le bulletin PDF. Veuillez réessayer.');
            }
        });
    }
}
