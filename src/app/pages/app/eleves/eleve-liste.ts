import {
    Component, computed, inject, OnInit, signal, ViewChild
} from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { MessageModule } from 'primeng/message';
import { GescolTableComponent, ColDef, GescolLoadEvent } from '@/app/shared/components/gescol-table.component';
import { DeleteConfirmDialogComponent } from '@/app/shared/components/delete-confirm-dialog.component';
import { EleveService, EleveResponse, EleveSearchParams, PageResponse } from '@/app/core/services/eleve.service';
import { AuthService } from '@/app/core/services/auth.service';
import { ParametrageService, NiveauResponse } from '@/app/core/services/parametrage.service';
function triggerDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
}

@Component({
    selector: 'app-eleve-liste',
    standalone: true,
    imports: [
        FormsModule,
        TranslocoDirective,
        ButtonModule,
        InputTextModule,
        SelectModule,
        MessageModule,
        GescolTableComponent,
        DeleteConfirmDialogComponent
    ],
    template: `
    <ng-container *transloco="let t; scope: 'app'; prefix: 'app'">
        <div class="card">
            <!-- En-tête -->
            <div class="flex justify-between items-center mb-4 flex-wrap gap-3">
                <h2 class="text-xl font-semibold m-0">
                    <i class="pi pi-graduation-cap mr-2" style="color:var(--color-primary)"></i>
                    {{ t('eleves.titre') }}
                </h2>
                <div class="flex gap-2 print-hide">
                    <button pButton icon="pi pi-print" [label]="t('commun.imprimer')"
                        class="p-button-outlined p-button-secondary"
                        (click)="imprimer()"></button>
                    <button pButton icon="pi pi-file-excel"
                        [label]="exportLoading() ? t('commun.exportEnCours') : t('commun.exporterExcel')"
                        class="p-button-outlined p-button-secondary"
                        [loading]="exportLoading()"
                        (click)="exporterXlsx()"></button>
                    <button pButton icon="pi pi-file-word"
                        [label]="exportDocxLoading() ? t('commun.exportEnCours') : t('commun.exporterDocx')"
                        class="p-button-outlined p-button-secondary"
                        [loading]="exportDocxLoading()"
                        (click)="exporterDocx()"></button>
                    @if (canCreate()) {
                        <button pButton icon="pi pi-plus" [label]="t('eleves.nouveau')"
                            class="p-button-success"
                            (click)="router.navigate(['/app/eleves/nouveau'])"></button>
                    }
                </div>
            </div>
            @if (successMsg()) {
                <p-message severity="success" [text]="successMsg()!" class="mb-3 block"></p-message>
            }

            <!-- Filtres de recherche -->
            <div class="grid grid-cols-2 md:grid-cols-6 gap-3 mb-4 print-hide">
                <input pInputText type="text"
                    [(ngModel)]="filters.nom"
                    [placeholder]="t('eleves.filtres.nom')" />
                <input pInputText type="text"
                    [(ngModel)]="filters.prenom"
                    [placeholder]="t('eleves.filtres.prenom')" />
                <input pInputText type="text"
                    [(ngModel)]="filters.matricule"
                    [placeholder]="t('eleves.filtres.matricule')" />
                <input pInputText type="text"
                    [(ngModel)]="filters.classeLibelle"
                    [placeholder]="t('eleves.filtres.classe')" />
                <p-select
                    [(ngModel)]="filters.niveauId"
                    [options]="niveauOptions()"
                    optionLabel="label" optionValue="value"
                    [showClear]="true"
                    [placeholder]="t('eleves.filtres.niveau')">
                </p-select>
                <p-select
                    [(ngModel)]="filters.sousSysteme"
                    [options]="sousSystemeOptions"
                    optionLabel="label" optionValue="value"
                    [showClear]="true"
                    [placeholder]="t('eleves.filtres.sousSysteme')">
                </p-select>
            </div>
            <div class="flex gap-2 mb-5 print-hide">
                <button pButton icon="pi pi-search" [label]="t('eleves.filtres.rechercher')"
                    (click)="onSearch()"></button>
                <button pButton icon="pi pi-times" [label]="t('eleves.filtres.reinitialiser')"
                    class="p-button-outlined p-button-secondary"
                    (click)="onReset()"></button>
            </div>

            <!-- Table -->
            <gescol-table
                #tableRef
                [columns]="columns(t)"
                [data]="data()"
                [showView]="true"
                [showEdit]="canCreate()"
                [showDelete]="canDelete()"
                (load)="onLoad($event)"
                (view)="onView($event)"
                (edit)="onEdit($event)"
                (delete)="onDeleteRequest($event)"
            ></gescol-table>
        </div>

        <!-- Dialog de confirmation de suppression -->
        <gescol-delete-confirm-dialog
            [(visible)]="deleteVisible"
            [itemLabel]="deleteLabel"
            [deleteFn]="deleteFn"
            (deleted)="onDeleted()"
        ></gescol-delete-confirm-dialog>
    </ng-container>
    `
})
export class EleveListe implements OnInit {
    protected router          = inject(Router);
    private eleveService      = inject(EleveService);
    private authService       = inject(AuthService);
    private transloco         = inject(TranslocoService);
    private parametrageSvc    = inject(ParametrageService);

    @ViewChild('tableRef') tableRef!: GescolTableComponent;

    readonly data         = signal<PageResponse<EleveResponse> | 'error' | undefined>(undefined);
    readonly successMsg   = signal<string | null>(null);
    readonly niveaux      = signal<NiveauResponse[]>([]);
    readonly exportLoading     = signal(false);
    readonly exportDocxLoading = signal(false);

    filters: EleveSearchParams = {};

    readonly sousSystemeOptions = [
        { label: 'Francophone', value: 'FRANCOPHONE' },
        { label: 'Anglophone',  value: 'ANGLOPHONE'  },
    ];

    niveauOptions(): { label: string; value: string }[] {
        return this.niveaux().map(n => ({ label: n.libelle, value: n.id }));
    }

    imprimer(): void { window.print(); }

    exporterXlsx(): void {
        if (this.exportLoading()) return;
        this.exportLoading.set(true);
        this.eleveService.exportXlsx(this.pendingFilters).subscribe({
            next: blob => { triggerDownload(blob, 'eleves.xlsx'); this.exportLoading.set(false); },
            error: () => this.exportLoading.set(false)
        });
    }

    exporterDocx(): void {
        if (this.exportDocxLoading()) return;
        this.exportDocxLoading.set(true);
        this.eleveService.exportDocx(this.pendingFilters).subscribe({
            next: blob => { triggerDownload(blob, 'eleves.docx'); this.exportDocxLoading.set(false); },
            error: () => this.exportDocxLoading.set(false)
        });
    }

    private currentSort = 'nom,asc';
    private pendingFilters: EleveSearchParams = {};

    readonly canCreate = computed(() => {
        const r = this.authService.role();
        return r === 'SUPER_ADMIN' || r === 'SECRETARIAT';
    });

    readonly canDelete = computed(() => this.authService.hasPermission('ELEVE_SUPPRIMER'));

    ngOnInit(): void {
        const s = history.state;
        if (s?.success === 'cree' || s?.success === 'modifie') {
            const key = s.success === 'cree' ? 'eleves.successCree' : 'eleves.successModifie';
            this.successMsg.set(this.transloco.translate('app.' + key));
            setTimeout(() => this.successMsg.set(null), 4000);
        }
        this.parametrageSvc.getNiveaux(0, 100, 'ordre,asc').subscribe({
            next: res => this.niveaux.set(res.content)
        });
    }

    columns(t: (k: string) => string): ColDef[] {
        return [
            { field: 'matricule',    header: t('eleves.colonnes.matricule'),  width: '130px' },
            { field: 'nom',          header: t('eleves.colonnes.nom'),         sortable: true },
            { field: 'prenom',       header: t('eleves.colonnes.prenom') },
            { field: 'classeLibelle',header: t('eleves.colonnes.classe') },
            { field: 'sexe',         header: t('eleves.colonnes.sexe'),        width: '70px' },
            { field: 'dateNaissance',header: t('eleves.colonnes.naissance'),   date: true, width: '120px', sortable: false }
        ];
    }

    // Déclenché par GescolTable à l'init et sur changement de page/tri
    onLoad(event: GescolLoadEvent): void {
        this.currentSort = event.sort;
        this.loadData(event.page, event.size, event.sort);
    }

    onSearch(): void {
        this.pendingFilters = { ...this.filters };
        this.tableRef?.resetPage(); // revient page 1, déclenche un nouvel onLoad via dt.reset()
    }

    onReset(): void {
        this.filters = {};
        this.pendingFilters = {};
        this.tableRef?.resetPage();
    }

    onView(row: EleveResponse): void {
        this.router.navigate(['/app/fiche-eleve'], { queryParams: { id: row.id } });
    }

    onEdit(row: EleveResponse): void {
        this.router.navigate(['/app/eleves', row.id, 'editer']);
    }

    // --- Suppression ---
    deleteVisible = false;
    deleteLabel = '';
    deleteFn: () => any = () => { throw new Error('deleteFn not set'); };

    onDeleteRequest(row: EleveResponse): void {
        this.deleteLabel = `${row.prenom} ${row.nom}`;
        this.deleteFn = () => this.eleveService.supprimer(row.id);
        this.deleteVisible = true;
    }

    onDeleted(): void {
        this.deleteVisible = false;
        this.tableRef?.resetPage();
    }

    private loadData(page: number, size: number, sort: string): void {
        this.data.set(undefined);
        this.eleveService.rechercher(this.pendingFilters, page, size, sort).subscribe({
            next:  (res) => this.data.set(res),
            error: ()    => this.data.set('error')
        });
    }
}
