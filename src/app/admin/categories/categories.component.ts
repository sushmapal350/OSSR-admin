import { Component, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Category } from '../../models/category.model';
import { CategoryService } from '../../services/category.service';

@Component({
  selector: 'app-categories',
  templateUrl: './categories.component.html',
  styleUrls: ['./categories.component.css'],
  standalone: false
})
export class CategoriesComponent implements OnInit {
  categories: Category[] = [];
  displayedColumns = ['name', 'slug', 'description', 'actions'];
  selectedCategoryId: string | null = null;

  form;

  constructor(
    private fb: FormBuilder,
    private categoryService: CategoryService,
    private snackBar: MatSnackBar
  ) {
    this.form = this.fb.group({
      name: ['', Validators.required],
      slug: [''],
      description: ['']
    });
  }

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.categoryService.getCategories().subscribe({
      next: (res: Category[]) => {
        this.categories = res;
      },
      error: () => {
        this.snackBar.open('Failed to load categories — check API connection', 'Close', { duration: 4000 });
      }
    });
  }

  editCategory(item: Category): void {
    this.selectedCategoryId = item._id;
    this.form.patchValue({
      name: item.name,
      slug: item.slug || '',
      description: item.description || ''
    });
  }

  cancelEdit(): void {
    this.selectedCategoryId = null;
    this.form.reset();
  }

  saveCategory(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload: Partial<Category> = {
      name: raw.name ?? '',
      slug: raw.slug ?? undefined,
      description: raw.description ?? undefined
    };

    const request$ = this.selectedCategoryId
      ? this.categoryService.updateCategory(this.selectedCategoryId, payload)
      : this.categoryService.createCategory(payload);

    request$.subscribe(() => {
      this.snackBar.open(this.selectedCategoryId ? 'Category updated' : 'Category created', 'Close', {
        duration: 2200
      });
      this.cancelEdit();
      this.loadCategories();
    });
  }

  deleteCategory(id: string): void {
    const isConfirmed = window.confirm('Delete this category?');
    if (!isConfirmed) {
      return;
    }

    this.categoryService.deleteCategory(id).subscribe(() => {
      this.snackBar.open('Category deleted', 'Close', { duration: 2200 });
      this.loadCategories();
    });
  }
}
