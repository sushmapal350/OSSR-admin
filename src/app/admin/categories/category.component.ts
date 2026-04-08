import { Component, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { Category } from '../../models/category.model';
import { CategoryService } from '../../services/category.service';

@Component({
  selector: 'app-category',
  templateUrl: './category.component.html',
  styleUrls: ['./category.component.scss'],
  standalone: false
})
export class CategoryComponent implements OnInit {
  categories: Category[] = [];
  selectedCategoryId: string | null = null;
  loading = false;
  submitting = false;
  deletingCategoryId: string | null = null;
  successMessage = '';
  errorMessage = '';

  readonly categoryForm = this.formBuilder.group({
    name: ['', [Validators.required]],
    slug: [''],
    description: ['']
  });

  constructor(
    private readonly formBuilder: FormBuilder,
    private readonly categoryService: CategoryService
  ) {}

  get isEditMode(): boolean {
    return this.selectedCategoryId !== null;
  }

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.loading = true;
    this.errorMessage = '';

    this.categoryService
      .getCategories()
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: (categories) => {
          this.categories = categories;
        },
        error: () => {
          this.errorMessage = 'Unable to load categories right now.';
        }
      });
  }

  submitCategory(): void {
    if (this.categoryForm.invalid || this.submitting) {
      this.categoryForm.markAllAsTouched();
      return;
    }

    this.submitting = true;
    this.successMessage = '';
    this.errorMessage = '';

    const formValue = this.categoryForm.getRawValue();
    const payload: Partial<Category> = {
      name: formValue.name?.trim() ?? '',
      slug: formValue.slug?.trim() || undefined,
      description: formValue.description?.trim() || undefined
    };

    const request$ = this.selectedCategoryId
      ? this.categoryService.updateCategory(this.selectedCategoryId, payload)
      : this.categoryService.createCategory(payload);

    request$
      .pipe(finalize(() => (this.submitting = false)))
      .subscribe({
        next: () => {
          this.successMessage = this.selectedCategoryId
            ? 'Category updated successfully.'
            : 'Category created successfully.';
          this.resetForm();
          this.loadCategories();
        },
        error: () => {
          this.errorMessage = this.selectedCategoryId
            ? 'Unable to update the category.'
            : 'Unable to create the category.';
        }
      });
  }

  editCategory(category: Category): void {
    this.selectedCategoryId = category._id;
    this.successMessage = '';
    this.errorMessage = '';
    this.categoryForm.patchValue({
      name: category.name,
      slug: category.slug ?? '',
      description: category.description ?? ''
    });
  }

  deleteCategory(category: Category): void {
    if (!category._id || this.deletingCategoryId) {
      return;
    }

    const confirmed = window.confirm(`Delete category "${category.name}"?`);
    if (!confirmed) {
      return;
    }

    this.deletingCategoryId = category._id;
    this.successMessage = '';
    this.errorMessage = '';

    this.categoryService
      .deleteCategory(category._id)
      .pipe(finalize(() => (this.deletingCategoryId = null)))
      .subscribe({
        next: () => {
          if (this.selectedCategoryId === category._id) {
            this.resetForm();
          }

          this.successMessage = 'Category deleted successfully.';
          this.categories = this.categories.filter((item) => item._id !== category._id);
        },
        error: () => {
          this.errorMessage = 'Unable to delete the category.';
        }
      });
  }

  resetForm(): void {
    this.selectedCategoryId = null;
    this.categoryForm.reset({
      name: '',
      slug: '',
      description: ''
    });
  }

  trackByCategoryId(_: number, category: Category): string {
    return category._id;
  }
}