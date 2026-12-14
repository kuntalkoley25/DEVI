package `in`.devijewels.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import `in`.devijewels.app.ui.DeviUiState
import `in`.devijewels.app.ui.components.formatInr
import `in`.devijewels.app.ui.theme.*

@Composable
fun ShopScreen(
    state: DeviUiState,
    initialCategory: String?,
    resolveImg: (String?) -> String,
    onFilter: (category: String?, purity: String?, occasion: String?, search: String?) -> Unit,
    onProductClick: (String) -> Unit,
    onToggleWishlist: (String) -> Unit
) {
    var search by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf(initialCategory ?: "all") }
    var selectedPurity by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(initialCategory) {
        if (initialCategory != null) {
            selectedCategory = initialCategory
            onFilter(
                if (initialCategory == "all") null else initialCategory,
                selectedPurity,
                null,
                search.ifBlank { null }
            )
        }
    }

    val wishlistIds = state.wishlist.map { it.productId }.toSet()

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(IvoryBg),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Craft & Plating Finish Rates Banner
        if (state.metalRates.isNotEmpty()) {
            item {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = GoldSoft,
                    border = BorderStroke(1.dp, BorderSand)
                ) {
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(16.dp)
                    ) {
                        items(state.metalRates) { r ->
                            Text(
                                text = "${r.purity}: ${formatInr(r.ratePerGram)}/g",
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = GoldDeep
                            )
                        }
                    }
                }
            }
        }

        item {
            Text(
                text = "Imitation Jewellery Atelier",
                fontFamily = FontFamily.Serif,
                fontSize = 26.sp,
                fontWeight = FontWeight.Medium
            )
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(
                value = search,
                onValueChange = {
                    search = it
                    onFilter(
                        if (selectedCategory == "all") null else selectedCategory,
                        selectedPurity,
                        null,
                        it.ifBlank { null }
                    )
                },
                leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
                placeholder = { Text("Search Kundan, Faux Polki, American Diamond...", fontSize = 13.sp) },
                singleLine = true,
                shape = RoundedCornerShape(10.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = CardWhite,
                    unfocusedContainerColor = CardWhite,
                    focusedBorderColor = GoldPrimary,
                    unfocusedBorderColor = BorderSand
                ),
                modifier = Modifier.fillMaxWidth()
            )
        }

        // Category & Purity Chips
        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                val cats = listOf("all" to "All") + state.categories.map { it.slug to it.name }
                items(cats) { (slug, name) ->
                    FilterChip(
                        selected = selectedCategory == slug,
                        onClick = {
                            selectedCategory = slug
                            onFilter(
                                if (slug == "all") null else slug,
                                selectedPurity,
                                null,
                                search.ifBlank { null }
                            )
                        },
                        label = { Text(name, fontSize = 12.sp) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = GoldSoft,
                            selectedLabelColor = GoldDeep
                        )
                    )
                }
            }
            Spacer(Modifier.height(6.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(
                    null to "All Finishes",
                    "1g Gold-Plated" to "1g Gold-Plated",
                    "22K Plated" to "22K Plated",
                    "18K Rose-Plated" to "Rose-Plated",
                    "AD Rhodium" to "AD Rhodium",
                    "Oxidised" to "Oxidised"
                ).forEach { (p, label) ->
                    item {
                        FilterChip(
                            selected = selectedPurity == p,
                            onClick = {
                                selectedPurity = p
                                onFilter(
                                    if (selectedCategory == "all") null else selectedCategory,
                                    p,
                                    null,
                                    search.ifBlank { null }
                                )
                            },
                            label = { Text(label, fontSize = 11.5.sp) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = GoldPrimary,
                                selectedLabelColor = InkText
                            )
                        )
                    }
                }
            }
        }

        val rows = state.catalogProducts.chunked(2)
        items(rows) { row ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                row.forEach { prod ->
                    ProductGridCard(
                        product = prod,
                        imageUrl = resolveImg(prod.primaryImage),
                        isSaved = wishlistIds.contains(prod.id),
                        onClick = { onProductClick(prod.slug) },
                        onToggleWishlist = { onToggleWishlist(prod.id) },
                        modifier = Modifier.weight(1f)
                    )
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
        }
    }
}
